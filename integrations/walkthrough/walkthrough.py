#!/usr/bin/env python3
"""Local media preparation and authenticated delivery of finished Walkthrough reports.

Network access occurs only in `publish`. This program never transcribes, calls a
model, installs dependencies, or uploads the original video/audio.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import importlib.util
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

MAX_ASSET_BYTES = 3 * 1024 * 1024
MAX_TOTAL_BYTES = 100 * 1024 * 1024
MAX_ASSETS = 100
MAX_JSON_BYTES = 1024 * 1024
KEY = re.compile(r"^[A-Za-z0-9_-]{1,80}$")
SECTIONS = {"roof", "exterior", "grounds", "structure", "roofspace", "electrical", "plumbing", "hvac", "interior", "kitchen", "bathrooms", "garage", "fireplace", "safety", "other"}
SEVERITIES = {"safety", "major", "minor", "maintenance", "note"}
PROCESSING = dict.fromkeys(("transcription", "analysis", "screenshots", "rendering"), "harness")


class PreparationError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise PreparationError(message)


def read_json(path):
    path = Path(path)
    require(path.stat().st_size <= 4 * 1024 * 1024, "JSON file exceeds 4 MiB")
    with path.open(encoding="utf-8") as stream:
        return json.load(stream)


def write_json(path, data):
    Path(path).write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def canonical(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()


def sha256(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def number(value, name, minimum=0, maximum=None):
    require(type(value) in (int, float) and math.isfinite(value), f"{name} must be a finite number")
    require(value >= minimum and (maximum is None or value <= maximum), f"{name} is outside the source duration or permitted range")
    return value


def new_file(path):
    path = Path(path).resolve()
    require(not path.exists(), f"Refusing to overwrite {path.name}; choose a new output path")
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def executable(name):
    found = shutil.which(name)
    require(found, f"{name} is unavailable in this harness; enable local media tools or prepare a bundle in a capable harness")
    return found


def run_media(args):
    completed = subprocess.run(args, capture_output=True, text=True, timeout=600)
    require(completed.returncode == 0, "Local media operation failed: " + completed.stderr[-1200:])
    return completed.stdout


def probe(video):
    path = Path(video).resolve(strict=True)
    require(path.is_file(), "Video must be a local file")
    data = json.loads(run_media([executable("ffprobe"), "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)]))
    streams = data.get("streams", [])
    require(any(s.get("codec_type") == "video" for s in streams), "Source contains no video stream")
    duration = number(float(data.get("format", {}).get("duration", 0)), "Source duration", minimum=0.001, maximum=86400)
    return {"sourceSha256": sha256(path), "durationSec": duration, "hasAudio": any(s.get("codec_type") == "audio" for s in streams), "byteLength": path.stat().st_size}


def preflight(args):
    capabilities = {"localFiles": True, "ffprobe": bool(shutil.which("ffprobe")), "ffmpeg": bool(shutil.which("ffmpeg")), "pdfRendering": importlib.util.find_spec("reportlab") is not None, "htmlRendering": True, "networkUploadConfigured": bool(os.environ.get("WALKTHROUGH_API_URL") and os.environ.get("WALKTHROUGH_API_KEY")), "nativeTranscriptDeclared": args.native_transcript, "nativeVisualAnalysisDeclared": args.native_visual_analysis}
    blockers = []
    if not capabilities["ffprobe"] or not capabilities["ffmpeg"]:
        blockers.append("This local-video workflow requires ffprobe and ffmpeg. A chat attachment alone does not establish these capabilities.")
    if not args.native_transcript:
        blockers.append("Confirm a reliable native transcript or an available local transcription method. This CLI includes no ASR service.")
    if not args.native_visual_analysis:
        blockers.append("Confirm the harness can inspect actual extracted frames. This CLI includes no visual model.")
    result = {"capabilities": capabilities, "readyToPrepare": not blockers, "blockers": blockers, "notes": ["Native capability flags are declarations by the harness, not an independent test of model capability.", "PDF is optional; HTML can be printed with the harness's browser. Outbound API permission must be checked by the harness before upload.", "Missing network credentials can be handled by downloading a finished bundle for manual import."]}
    if args.video and capabilities["ffprobe"]:
        result["source"] = probe(args.video)
    return result


def extract(args):
    source = probe(args.video)
    require(1 <= len(args.timestamps) <= 99, "Select between 1 and 99 evidence frames")
    require(len(set(args.timestamps)) == len(args.timestamps), "Repeated screenshot timestamps are not permitted")
    for timestamp in args.timestamps:
        number(timestamp, "Screenshot timestamp", maximum=source["durationSec"])
        require(timestamp < source["durationSec"], "Screenshot timestamp must precede the end of the video")
    folder = Path(args.out).resolve()
    require(not folder.exists(), "Screenshot output directory already exists; choose a new directory")
    folder.mkdir(parents=True)
    entries = []
    for index, timestamp in enumerate(args.timestamps, 1):
        key = f"frame_{index:03d}"
        path = folder / f"{key}.jpg"
        run_media([executable("ffmpeg"), "-nostdin", "-hide_banner", "-loglevel", "error", "-n", "-i", str(Path(args.video).resolve()), "-ss", str(timestamp), "-map", "0:v:0", "-frames:v", "1", "-vf", "scale='min(1600,iw)':-2", "-q:v", "3", str(path)])
        require(path.exists() and path.stat().st_size > 0, f"No frame decoded at {timestamp} seconds")
        require(path.stat().st_size <= MAX_ASSET_BYTES, f"Frame at {timestamp} seconds exceeds 3 MiB")
        entries.append({"key": key, "path": path.name, "timestampSec": timestamp, "sha256": sha256(path)})
    receipt = {"schemaVersion": 1, "source": source, "method": "ffmpeg-source-frame", "frames": entries}
    write_json(folder / "frames.json", receipt)
    return {"receipt": str(folder / "frames.json"), "frames": len(entries), "sourceSha256": source["sourceSha256"]}


def extract_audio(args):
    source = probe(args.video)
    require(source["hasAudio"], "Source has no audio stream; do not invent a transcript")
    path = new_file(args.out)
    require(path.suffix.lower() == ".wav", "Audio output must have a .wav extension")
    run_media([executable("ffmpeg"), "-nostdin", "-hide_banner", "-loglevel", "error", "-n", "-i", str(Path(args.video).resolve()), "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(path)])
    return {"audioPath": str(path), "sourceSha256": source["sourceSha256"], "note": "Local ASR input only. No audio is uploaded by this CLI."}


def confined_file(root, relative):
    require(isinstance(relative, str) and relative, "Artifact path must be a relative string")
    require(not Path(relative).is_absolute(), "Absolute artifact paths are not permitted")
    path = (root / relative).resolve(strict=True)
    require(path.is_relative_to(root.resolve()), "Artifact path escapes its bundle directory")
    require(path.is_file(), "Artifact path is not a file")
    return path


def frame_files(receipt_path):
    path = Path(receipt_path).resolve()
    receipt = read_json(path)
    source = receipt["source"]
    number(source["durationSec"], "Source duration", minimum=0.001, maximum=86400)
    require(re.fullmatch(r"[a-f0-9]{64}", source["sourceSha256"]) is not None, "Invalid source digest")
    files = {}
    for frame in receipt["frames"]:
        require(KEY.fullmatch(frame["key"]) and frame["key"] not in files, "Invalid or duplicated frame key")
        number(frame["timestampSec"], "Screenshot timestamp", maximum=source["durationSec"])
        local = confined_file(path.parent, frame["path"])
        require(sha256(local) == frame["sha256"], f"Frame hash changed: {frame['key']}")
        files[frame["key"]] = local
    require(len(files) <= 99, "Too many frames")
    return receipt, files


def text_field(data, field, allow_empty=False):
    require(isinstance(data.get(field), str) and (allow_empty or data[field].strip()), f"{field} must be text")


def validate_result(result, duration, image_keys=None):
    require(result.get("processing") == PROCESSING, "Every processing stage must be declared as performed in the harness")
    transcript = result["transcript"]
    text_field(transcript, "text", allow_empty=True)
    number(transcript["durationSec"], "Transcript duration", minimum=0.001)
    require(abs(transcript["durationSec"] - duration) <= 0.05, "Transcript duration must match the original source duration")
    require(isinstance(transcript["utterances"], list), "Transcript utterances must be a list")
    previous = -1
    for utterance in transcript["utterances"]:
        number(utterance["start"], "Utterance start", maximum=duration)
        number(utterance["end"], "Utterance end", minimum=utterance["start"], maximum=duration)
        require(utterance["start"] >= previous, "Utterances must be ordered by start time")
        previous = utterance["start"]
        text_field(utterance, "text")
    analysis = result["analysis"]
    for field in ("headline", "overview", "conditionSummary"):
        text_field(analysis, field)
    for field in ("topPriorities", "positives"):
        require(isinstance(analysis[field], list) and all(isinstance(x, str) for x in analysis[field]), f"{field} must be a text list")
    require(analysis.get("scopeNotes") is None or isinstance(analysis["scopeNotes"], str), "scopeNotes must be text or null")
    require(isinstance(result["findings"], list) and len(result["findings"]) <= 300, "Findings must be a list of at most 300 items")
    keys = set()
    for finding in result["findings"]:
        require(KEY.fullmatch(finding["key"]) and finding["key"] not in keys, "Invalid or duplicated finding key")
        keys.add(finding["key"])
        require(finding["section"] in SECTIONS and finding["severity"] in SEVERITIES, "Unknown finding section or severity")
        for field in ("title", "whatWeFound", "whatItMeans", "whatToDo"):
            text_field(finding, field)
        if finding.get("timestampSec") is not None:
            number(finding["timestampSec"], "Finding timestamp", maximum=duration)
        if finding.get("timestampEndSec") is not None:
            require(finding.get("timestampSec") is not None, "End timestamp requires a start timestamp")
            number(finding["timestampEndSec"], "Finding end timestamp", minimum=finding["timestampSec"], maximum=duration)
        if finding.get("transcriptQuote"):
            quote = " ".join(finding["transcriptQuote"].split())
            require(quote in " ".join(transcript["text"].split()), "Finding transcript quote is absent from the source transcript")
        require(isinstance(finding["artifactKeys"], list), "artifactKeys must be a list")
        if image_keys is not None:
            require(all(key in image_keys for key in finding["artifactKeys"]), "A finding references an undeclared image")
    if result.get("coverArtifactKey") and image_keys is not None:
        require(result["coverArtifactKey"] in image_keys, "Cover must reference a declared image")


def media_type(path):
    with path.open("rb") as stream:
        head = stream.read(16)
    if head.startswith(b"\xff\xd8\xff"):
        return "image", "image/jpeg", ".jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image", "image/png", ".png"
    if head.startswith(b"RIFF") and head[8:12] == b"WEBP":
        return "image", "image/webp", ".webp"
    if head.startswith(b"%PDF-"):
        return "pdf", "application/pdf", ".pdf"
    raise PreparationError("Only finished JPEG, PNG, WebP and PDF files can be sent")


def pack(args):
    source = probe(args.video)
    receipt, images = frame_files(args.frames)
    require(receipt["source"]["sourceSha256"] == source["sourceSha256"], "Screenshots belong to a different source video")
    result = read_json(args.result)
    validate_result(result, source["durationSec"], set(images))
    property_data = read_json(args.property)
    text_field(property_data, "address")
    artifacts = dict(images)
    if args.pdf:
        require("rendered_report" not in artifacts, "Reserved artifact key rendered_report")
        artifacts["rendered_report"] = Path(args.pdf).resolve(strict=True)
        require(media_type(artifacts["rendered_report"])[0] == "pdf", "Rendered report must be a PDF")
        result["renderedArtifactKey"] = "rendered_report"
    else:
        require(not result.get("renderedArtifactKey"), "A renderedArtifactKey requires --pdf")
    require(len(artifacts) <= MAX_ASSETS, "Bundle allows at most 100 artifacts")
    target = Path(args.out).resolve()
    require(not target.exists(), "Bundle output already exists; choose a new directory")
    manifest, file_map = [], {}
    for key, path in artifacts.items():
        kind, content_type, suffix = media_type(path)
        require(kind == ("pdf" if key == "rendered_report" else "image"), "Frame receipts must reference images")
        size = path.stat().st_size
        require(0 < size <= MAX_ASSET_BYTES, f"Artifact {key} exceeds 3 MiB or is empty")
        manifest.append({"key": key, "kind": kind, "contentType": content_type, "byteLength": size, "sha256": sha256(path)})
        file_map[key] = "artifacts/" + key + suffix
    require(sum(item["byteLength"] for item in manifest) <= MAX_TOTAL_BYTES, "Bundle exceeds 100 MiB")
    creation = {"property": property_data, "harness": {"name": args.harness_name, "sourceSha256": source["sourceSha256"], "durationSec": source["durationSec"]}, "artifacts": manifest}
    if args.model:
        creation["harness"]["model"] = args.model
    creation["idempotencyKey"] = "wt-" + hashlib.sha256(canonical({"create": creation, "result": result})).hexdigest()
    target.mkdir(parents=True)
    (target / "artifacts").mkdir()
    for key, path in artifacts.items():
        shutil.copyfile(path, target / file_map[key])
    bundle = {"schemaVersion": 1, "create": creation, "result": result, "files": file_map}
    write_json(target / "bundle.json", bundle)
    validate_bundle(target / "bundle.json")
    return {"bundle": str(target / "bundle.json"), "idempotencyKey": creation["idempotencyKey"], "artifacts": len(manifest), "originalVideoIncluded": False}


def validate_bundle(path):
    path = Path(path).resolve()
    data = read_json(path)
    require(data["schemaVersion"] == 1, "Unsupported bundle version")
    creation = data["create"]
    require(isinstance(creation["idempotencyKey"], str) and re.fullmatch(r"[A-Za-z0-9_-]{8,120}", creation["idempotencyKey"]), "Invalid idempotency key")
    text_field(creation["property"], "address")
    text_field(creation["harness"], "name")
    require(re.fullmatch(r"[a-f0-9]{64}", creation["harness"]["sourceSha256"]) is not None, "Invalid source hash")
    duration = number(creation["harness"]["durationSec"], "Source duration", minimum=0.001, maximum=86400)
    require(len(creation["artifacts"]) <= MAX_ASSETS, "Bundle allows at most 100 artifacts")
    require(len(canonical(creation)) <= MAX_JSON_BYTES and len(canonical(data["result"])) <= MAX_JSON_BYTES, "Create/result JSON exceeds the API's 1 MiB request limit")
    seen, image_keys, pdf_keys, size = set(), set(), set(), 0
    for artifact in creation["artifacts"]:
        key = artifact["key"]
        require(KEY.fullmatch(key) and key not in seen, "Invalid or duplicated artifact key")
        seen.add(key)
        local = confined_file(path.parent, data["files"][key])
        kind, content_type, _ = media_type(local)
        require(artifact["kind"] == kind and artifact["contentType"] == content_type, "Artifact type does not match its file signature")
        length = local.stat().st_size
        require(0 < length <= MAX_ASSET_BYTES and artifact["byteLength"] == length, "Artifact length is incorrect or over 3 MiB")
        require(artifact["sha256"] == sha256(local), "Artifact digest mismatch")
        size += length
        (image_keys if kind == "image" else pdf_keys).add(key)
    require(set(data["files"]) == seen, "The bundle file map must exactly match its manifest")
    require(size <= MAX_TOTAL_BYTES, "Bundle exceeds 100 MiB")
    validate_result(data["result"], duration, image_keys)
    if data["result"].get("renderedArtifactKey"):
        require(data["result"]["renderedArtifactKey"] in pdf_keys, "Rendered report must reference a declared PDF")
    return data


def archive(args):
    path = Path(args.bundle).resolve()
    bundle = validate_bundle(path)
    target = new_file(args.out)
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as output:
        output.write(path, "bundle.json")
        for relative in bundle["files"].values():
            output.write(confined_file(path.parent, relative), relative)
    return {"archive": str(target), "note": "Contains only prepared report JSON and finished image/PDF artifacts."}


def render(args):
    result, property_data = read_json(args.result), read_json(args.property)
    receipt, files = frame_files(args.frames)
    validate_result(result, receipt["source"]["durationSec"], set(files))
    text_field(property_data, "address")
    destination = new_file(args.out)
    require(destination.suffix.lower() == ".html", "HTML output must use .html")
    esc = lambda text: html.escape(str(text), quote=True)
    image_folder = destination.with_suffix("").name + "_images"
    image_output = destination.parent / image_folder
    require(not image_output.exists(), "Rendered image directory already exists")
    image_output.mkdir()
    sources = {}
    for key, source in files.items():
        suffix = media_type(source)[2]
        require(media_type(source)[0] == "image", "Rendering frame must be an image")
        target = image_output / (key + suffix)
        shutil.copyfile(source, target)
        sources[key] = image_folder + "/" + target.name
    analysis = result["analysis"]
    sections = []
    for finding in result["findings"]:
        timestamp = finding.get("timestampSec")
        when = f" - source {int(timestamp // 60):02d}:{int(timestamp % 60):02d}" if timestamp is not None else ""
        photos = "".join(f'<figure><img src="{esc(sources[key])}" alt="Source frame for {esc(finding["title"])}"><figcaption>Original source frame{esc(when)}</figcaption></figure>' for key in finding["artifactKeys"])
        detail = "".join(f'<h3>{label}</h3><p>{esc(finding[field])}</p>' for label, field in (("What we found", "whatWeFound"), ("What it means", "whatItMeans"), ("What to do", "whatToDo")))
        sections.append(f'<article><div class="eyebrow">{esc(finding["section"])} / {esc(finding["severity"])}{esc(when)}</div><h2>{esc(finding["title"])}</h2>{photos}{detail}</article>')
    priorities = "".join(f"<li>{esc(item)}</li>" for item in analysis["topPriorities"])
    positives = "".join(f"<li>{esc(item)}</li>" for item in analysis["positives"])
    markup = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'"><title>{esc(property_data["address"])} - Walkthrough</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f3f3ef;color:#192c2b;font:16px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}}main{{max-width:900px;margin:auto;padding:48px 28px}}header{{border-top:8px solid #216153;padding-top:24px;margin-bottom:36px}}.brand{{font-size:22px;font-weight:750;letter-spacing:-1px}}.eyebrow{{text-transform:uppercase;font-size:11px;letter-spacing:1.5px;color:#45635c}}h1{{font-size:42px;line-height:1.1;margin:24px 0 12px}}h2{{font-size:26px;line-height:1.2}}h3{{font-size:14px;margin:22px 0 4px}}p{{white-space:pre-wrap}}.summary,article{{background:white;padding:28px;margin:24px 0;border:1px solid #dde3dc;border-radius:12px}}figure{{margin:20px 0}}img{{width:100%;max-height:450px;object-fit:contain;background:#eef1eb}}figcaption,footer{{font-size:12px;color:#566c65}}footer{{margin:36px 0}}@media print{{body{{background:white;font-size:11pt}}main{{max-width:none;padding:0}}h1{{font-size:30pt}}article{{break-inside:avoid-page;border-radius:0}}img{{max-height:85mm}}@page{{size:A4;margin:17mm}}}}
</style></head><body><main><header><div class="brand">walkthrough.</div><p class="eyebrow">Prepared in your AI workspace / Draft for review</p><h1>{esc(property_data["address"])}</h1><p>{esc(analysis["headline"])}</p></header><section class="summary"><h2>Inspection summary</h2><p>{esc(analysis["overview"])}</p><p>{esc(analysis["conditionSummary"])}</p><h3>Priorities</h3><ul>{priorities}</ul><h3>Positive observations</h3><ul>{positives}</ul><h3>Scope and limitations</h3><p>{esc(analysis.get("scopeNotes") or "Only visible and narrated conditions in the supplied video were considered.")}</p></section>{''.join(sections)}<footer>Source SHA-256: {esc(receipt["source"]["sourceSha256"])}<br>Video-based observations require human review. This report does not replace an on-site professional inspection.</footer></main></body></html>'''
    destination.write_text(markup, encoding="utf-8")
    response = {"html": str(destination), "pdf": None}
    if args.pdf_out:
        pdf = new_file(args.pdf_out)
        require(pdf.suffix.lower() == ".pdf", "PDF output must use .pdf")
        render_pdf(pdf, property_data, result, files, receipt["source"])
        require(pdf.stat().st_size <= MAX_ASSET_BYTES, "Rendered PDF exceeds 3 MiB; reduce selected images before packaging")
        response["pdf"] = str(pdf)
    return response


def render_pdf(path, property_data, result, files, source):
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.lib.utils import ImageReader
        from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, KeepTogether
    except ImportError as exc:
        raise PreparationError("HTML is ready, but reportlab is unavailable. Use the harness's existing PDF library/runtime or browser print; no dependency was installed.") from exc
    styles = getSampleStyleSheet()
    for style in (styles["Normal"], styles["BodyText"]):
        style.fontName = "Helvetica"
        style.fontSize = 10
        style.leading = 15
        style.textColor = colors.HexColor("#243932")
    styles.add(ParagraphStyle(name="WTTitle", parent=styles["Title"], alignment=0, fontSize=29, leading=33, textColor=colors.HexColor("#174e41"), spaceAfter=16))
    styles.add(ParagraphStyle(name="WTLabel", fontSize=8, leading=12, textColor=colors.HexColor("#507268"), spaceBefore=10, spaceAfter=4))
    story = []
    def para(value, style="BodyText"):
        return Paragraph(html.escape(str(value)).replace("\n", "<br/>"), styles[style])
    story += [para("walkthrough. / DRAFT FOR REVIEW", "WTLabel"), Spacer(1, 14), para(property_data["address"], "WTTitle"), para(result["analysis"]["headline"], "Heading2")]
    for field in ("overview", "conditionSummary"):
        story += [para(result["analysis"][field]), Spacer(1, 10)]
    for title, field in (("Priorities", "topPriorities"), ("Positive observations", "positives")):
        story.append(para(title, "Heading2"))
        for item in result["analysis"][field]:
            story.append(para("- " + item))
    story += [para("Scope and limitations", "Heading2"), para(result["analysis"].get("scopeNotes") or "Only visible and narrated conditions in the supplied video were considered."), Spacer(1, 20)]
    for finding in result["findings"]:
        stamp = finding.get("timestampSec")
        when = f" / source {int(stamp // 60):02d}:{int(stamp % 60):02d}" if stamp is not None else ""
        story.append(KeepTogether([para(finding["section"].upper() + " / " + finding["severity"].upper() + when, "WTLabel"), para(finding["title"], "Heading2")]))
        for key in finding["artifactKeys"]:
            width, height = ImageReader(str(files[key])).getSize()
            scale = min(475 / width, 210 / height)
            story += [Image(str(files[key]), width=width * scale, height=height * scale, hAlign="LEFT"), Spacer(1, 6)]
        for label, field in (("What we found", "whatWeFound"), ("What it means", "whatItMeans"), ("What to do", "whatToDo")):
            story.append(KeepTogether([para(label, "Heading3"), para(finding[field])]))
        story.append(Spacer(1, 16))
    story += [para("Source SHA-256", "WTLabel"), para(source["sourceSha256"]), para("Video-based observations require human review and do not replace an on-site professional inspection.", "WTLabel")]
    def page_footer(canvas, doc):
        canvas.setStrokeColor(colors.HexColor("#d5dfd6"))
        canvas.line(48, 40, A4[0] - 48, 40)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#507268"))
        canvas.drawString(48, 27, "walkthrough. / Prepared in your AI workspace")
        canvas.drawRightString(A4[0] - 48, 27, str(doc.page))
    SimpleDocTemplate(str(path), pagesize=A4, rightMargin=48, leftMargin=48, topMargin=42, bottomMargin=58, title=property_data["address"] + " - Walkthrough", author="Walkthrough harness integration").build(story, onFirstPage=page_footer, onLaterPages=page_footer)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class APIClient:
    def __init__(self, base_url, token):
        parsed = urllib.parse.urlsplit(base_url)
        local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
        require(parsed.scheme == "https" or (parsed.scheme == "http" and local), "API URL must use HTTPS (HTTP is permitted only on localhost)")
        require(parsed.hostname and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment, "API URL must not contain credentials, a query, or a fragment")
        require(parsed.path in ("", "/"), "API URL must be the site origin without a path")
        require(token and "\n" not in token and "\r" not in token, "Set WALKTHROUGH_API_KEY to a valid private API key")
        self.base_url, self.token = base_url.rstrip("/"), token
        self.opener = urllib.request.build_opener(NoRedirect())

    def request(self, method, endpoint, payload=None, content_type="application/json"):
        data = canonical(payload) if payload is not None and content_type == "application/json" else payload
        request = urllib.request.Request(self.base_url + endpoint, data=data, method=method, headers={"Authorization": "Bearer " + self.token, "Content-Type": content_type, "Accept": "application/json", "User-Agent": "walkthrough-harness/1"})
        for attempt in range(3):
            try:
                with self.opener.open(request, timeout=90) as response:
                    raw = response.read(2 * 1024 * 1024 + 1)
                    require(len(raw) <= 2 * 1024 * 1024, "API response exceeds limit")
                    return json.loads(raw) if raw else {}
            except urllib.error.HTTPError as error:
                if error.code in (429, 502, 503, 504) and attempt < 2:
                    time.sleep(attempt + 1)
                    continue
                raise PreparationError(f"API {method} request failed with HTTP {error.code}. Bundle is retained; rerun safely with the same idempotency key after resolving the error.") from error
            except (urllib.error.URLError, TimeoutError) as error:
                if attempt < 2:
                    time.sleep(attempt + 1)
                    continue
                raise PreparationError("API connection failed. Bundle is retained for retry or manual import; no source media was sent.") from error


def publish(args):
    require(not args.publish or args.approved, "Public sharing requires --publish --approved after the user has approved the prepared report")
    bundle_path = Path(args.bundle).resolve()
    bundle = validate_bundle(bundle_path)
    client = APIClient(args.api_url or os.environ.get("WALKTHROUGH_API_URL", ""), os.environ.get("WALKTHROUGH_API_KEY", ""))
    inspection = client.request("POST", "/api/v1/inspections", bundle["create"])
    identifier = inspection["id"]
    require(isinstance(identifier, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,120}", identifier), "Server returned an invalid inspection identifier")
    base = "/api/v1/inspections/" + identifier
    uploaded = {entry["key"] for entry in inspection.get("artifacts", []) if entry.get("uploaded")}
    if inspection.get("status") not in ("review", "ready", "published"):
        for artifact in bundle["create"]["artifacts"]:
            if artifact["key"] in uploaded:
                continue
            local = confined_file(bundle_path.parent, bundle["files"][artifact["key"]])
            client.request("PUT", base + "/artifacts/" + artifact["key"], local.read_bytes(), artifact["contentType"])
    # Even a completed intake must compare this exact result with the server's
    # stored hash. Otherwise edits to a local bundle could be silently ignored.
    inspection = client.request("PUT", base + "/result", bundle["result"])
    if args.publish:
        require(args.approved, "Public sharing requires --publish --approved after the user has approved the prepared report")
        inspection = client.request("POST", base + "/publish", {"approved": True})
    # Do not persist private API credentials or the returned sharing password.
    receipt = {key: inspection.get(key) for key in ("id", "reportId", "status", "reviewUrl", "shareUrl")}
    write_json(bundle_path.parent / "delivery.json", receipt)
    if inspection.get("password"):
        receipt["password"] = inspection["password"]
    return receipt


def parser():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="command", required=True)
    check = commands.add_parser("preflight", help="Report actual local capabilities and missing harness declarations")
    check.add_argument("--video")
    check.add_argument("--native-transcript", action="store_true", help="Harness declares a reliable native or local transcript is available")
    check.add_argument("--native-visual-analysis", action="store_true", help="Harness declares it can visually inspect actual frames")
    p = commands.add_parser("probe", help="Hash and inspect a local source video")
    p.add_argument("video")
    frames = commands.add_parser("extract", help="Extract selected unretouched source frames locally")
    frames.add_argument("video")
    frames.add_argument("--timestamps", type=float, nargs="+", required=True)
    frames.add_argument("--out", required=True)
    audio = commands.add_parser("audio", help="Extract optional local audio for in-harness ASR")
    audio.add_argument("video")
    audio.add_argument("--out", required=True)
    rendering = commands.add_parser("render", help="Render an escaped local HTML report and optional local PDF")
    for flag in ("result", "property", "frames", "out"):
        rendering.add_argument("--" + flag, required=True)
    rendering.add_argument("--pdf-out")
    packing = commands.add_parser("pack", help="Create a hashed bundle of finished JSON and artifacts")
    for flag in ("video", "result", "property", "frames", "out", "harness-name"):
        packing.add_argument("--" + flag, required=True)
    packing.add_argument("--model")
    packing.add_argument("--pdf")
    validation = commands.add_parser("validate", help="Validate bundle hashes, paths, source timestamps and references")
    validation.add_argument("bundle")
    zipping = commands.add_parser("archive", help="Create a portable ZIP for download/manual import")
    zipping.add_argument("bundle")
    zipping.add_argument("--out", required=True)
    delivery = commands.add_parser("publish", help="Send a prepared report for private site review; public sharing is explicit")
    delivery.add_argument("bundle")
    delivery.add_argument("--api-url")
    delivery.add_argument("--publish", action="store_true", help="Enable sharing after user review")
    delivery.add_argument("--approved", action="store_true", help="User explicitly approved this prepared report for publication")
    return cli


def main():
    args = parser().parse_args()
    try:
        if args.command == "probe":
            result = probe(args.video)
        elif args.command == "validate":
            data = validate_bundle(args.bundle)
            result = {"valid": True, "artifacts": len(data["create"]["artifacts"]), "idempotencyKey": data["create"]["idempotencyKey"]}
        else:
            result = {"preflight": preflight, "extract": extract, "audio": extract_audio, "render": render, "pack": pack, "archive": archive, "publish": publish}[args.command](args)
        print(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False))
        return 2 if args.command == "preflight" and not result["readyToPrepare"] else 0
    except (PreparationError, OSError, KeyError, TypeError, json.JSONDecodeError, subprocess.TimeoutExpired) as error:
        print(json.dumps({"error": str(error)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

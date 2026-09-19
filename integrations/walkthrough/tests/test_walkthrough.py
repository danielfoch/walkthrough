import argparse
import copy
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch
import urllib.error

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("walkthrough", ROOT / "walkthrough.py")
wt = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(wt)


def sample_result():
    return wt.read_json(ROOT / "examples/result.json")


class ValidationTests(unittest.TestCase):
    def test_source_timestamp_bounds_and_unordered_transcript(self):
        result = sample_result()
        result["findings"][0]["timestampSec"] = 4.1
        with self.assertRaisesRegex(wt.PreparationError, "outside"):
            wt.validate_result(result, 4, {"frame_001"})
        result = sample_result()
        result["transcript"]["utterances"] = [{"start": 2, "end": 3, "text": "Second"}, {"start": 1, "end": 2, "text": "First"}]
        with self.assertRaisesRegex(wt.PreparationError, "ordered"):
            wt.validate_result(result, 4, {"frame_001"})

    def test_real_source_duration_must_match(self):
        with self.assertRaisesRegex(wt.PreparationError, "duration must match"):
            wt.validate_result(sample_result(), 4.1, {"frame_001"})

    def test_quote_must_exist_in_transcript(self):
        result = sample_result()
        result["findings"][0]["transcriptQuote"] = "There was extensive damage"
        with self.assertRaisesRegex(wt.PreparationError, "quote is absent"):
            wt.validate_result(result, 4, {"frame_001"})

    def test_references_only_declared_images(self):
        with self.assertRaisesRegex(wt.PreparationError, "undeclared image"):
            wt.validate_result(sample_result(), 4, {"other_frame"})

    def test_cloud_processing_is_rejected(self):
        result = sample_result()
        result["processing"]["transcription"] = "server"
        with self.assertRaisesRegex(wt.PreparationError, "performed in the harness"):
            wt.validate_result(result, 4, {"frame_001"})

    def test_nonfinite_and_bool_timestamps_rejected(self):
        for stamp in (float("nan"), float("inf"), True, -1):
            result = sample_result()
            result["findings"][0]["timestampSec"] = stamp
            with self.subTest(stamp=stamp), self.assertRaises(wt.PreparationError):
                wt.validate_result(result, 4, {"frame_001"})

    def test_bundle_file_paths_cannot_escape(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "bundle"
            root.mkdir()
            outside = Path(temp) / "private.txt"
            outside.write_text("not an artifact")
            with self.assertRaisesRegex(wt.PreparationError, "escapes"):
                wt.confined_file(root, "../private.txt")
            with self.assertRaisesRegex(wt.PreparationError, "Absolute"):
                wt.confined_file(root, str(outside))
            (root / "link.txt").symlink_to(outside)
            with self.assertRaisesRegex(wt.PreparationError, "escapes"):
                wt.confined_file(root, "link.txt")

    def test_network_credentials_require_https_and_no_redirects(self):
        for url in ("http://example.org", "https://user:password@example.org", "https://example.org?secret=x", "https://example.org/api"):
            with self.subTest(url=url), self.assertRaises(wt.PreparationError):
                wt.APIClient(url, "test-token")
        wt.APIClient("http://127.0.0.1:8080", "test-token")
        self.assertIsNone(wt.NoRedirect().redirect_request(None, None, 307, "Redirect", {}, "https://other.example"))

    def test_public_share_approval_is_checked_before_any_delivery(self):
        with patch.object(wt, "APIClient") as api, self.assertRaisesRegex(wt.PreparationError, "--approved"):
            wt.publish(argparse.Namespace(bundle="does-not-exist", publish=True, approved=False))
        api.assert_not_called()

    def test_preflight_does_not_invent_model_capabilities(self):
        result = wt.preflight(argparse.Namespace(video=None, native_transcript=False, native_visual_analysis=False))
        self.assertFalse(result["readyToPrepare"])
        self.assertGreaterEqual(len(result["blockers"]), 2)


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "Local ffmpeg/ffprobe unavailable")
class LocalPipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.temp.name)
        cls.example = cls.root / "example"
        subprocess.run([__import__("sys").executable, str(ROOT / "examples/make_example.py"), "--out", str(cls.example)], check=True, capture_output=True)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_generated_video_roundtrip_and_artifact_hashes(self):
        source = wt.probe(self.example / "synthetic-demo.mp4")
        self.assertEqual(source["durationSec"], 4)
        bundle = wt.validate_bundle(self.example / "bundle/bundle.json")
        self.assertEqual(bundle["create"]["harness"]["sourceSha256"], source["sourceSha256"])
        self.assertEqual(len(bundle["create"]["artifacts"]), 2)
        self.assertTrue(all(item["kind"] == "image" for item in bundle["create"]["artifacts"]))
        import zipfile
        with zipfile.ZipFile(self.example / "walkthrough-bundle.zip") as archive:
            self.assertEqual(set(archive.namelist()), {"bundle.json", "artifacts/frame_001.jpg", "artifacts/frame_002.jpg"})

    def test_frame_timestamps_rejected_before_writing(self):
        output = self.root / "invalid-frames"
        with self.assertRaisesRegex(wt.PreparationError, "precede the end"):
            wt.extract(argparse.Namespace(video=self.example / "synthetic-demo.mp4", timestamps=[4], out=output))
        self.assertFalse(output.exists())

    def test_original_video_is_never_overwritten(self):
        source = self.example / "synthetic-demo.mp4"
        digest = wt.sha256(source)
        with self.assertRaisesRegex(wt.PreparationError, "Refusing to overwrite"):
            wt.extract_audio(argparse.Namespace(video=source, out=source))
        self.assertEqual(wt.sha256(source), digest)

    def test_artifact_tampering_rejected(self):
        copy_root = self.root / "tampered"
        shutil.copytree(self.example / "bundle", copy_root)
        image = copy_root / "artifacts/frame_001.jpg"
        raw = bytearray(image.read_bytes())
        raw[-5] ^= 1
        image.write_bytes(raw)
        with self.assertRaisesRegex(wt.PreparationError, "digest mismatch"):
            wt.validate_bundle(copy_root / "bundle.json")

    def test_render_escapes_property_and_finding_markup(self):
        folder = self.root / "escaped"
        folder.mkdir()
        prop = folder / "property.json"
        result_path = folder / "result.json"
        wt.write_json(prop, {"address": '<script>alert("property")</script>'})
        result = sample_result()
        result["findings"][0]["whatWeFound"] = '<img src="https://untrusted.example/leak" onerror="alert(1)">'
        wt.write_json(result_path, result)
        output = folder / "report.html"
        wt.render(argparse.Namespace(property=prop, result=result_path, frames=self.example / "frames/frames.json", out=output, pdf_out=None))
        markup = output.read_text()
        self.assertNotIn("<script>", markup)
        self.assertNotIn('<img src="https://', markup)
        self.assertIn("&lt;script&gt;", markup)
        self.assertIn("Content-Security-Policy", markup)

    @unittest.skipUnless(importlib.util.find_spec("reportlab"), "Optional reportlab unavailable")
    def test_pdf_is_rendered_locally_with_finished_signature(self):
        output = self.root / "finished.pdf"
        receipt, images = wt.frame_files(self.example / "frames/frames.json")
        wt.render_pdf(output, {"address": "Synthetic fixture"}, sample_result(), images, receipt["source"])
        self.assertEqual(wt.media_type(output)[0], "pdf")
        self.assertLess(output.stat().st_size, wt.MAX_ASSET_BYTES)

    def test_http_delivery_is_idempotent_and_never_sends_source_media(self):
        events, state = [], {"status": "uploading", "key": None, "uploaded": set(), "conflict": False}
        artifact_list = wt.validate_bundle(self.example / "bundle/bundle.json")["create"]["artifacts"]
        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def handle_request(self):
                body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
                events.append((self.command, self.path, self.headers.get("Content-Type"), body))
                if self.headers.get("Authorization") != "Bearer private-test-key":
                    self.send_error(401)
                    return
                if self.command == "POST" and self.path == "/api/v1/inspections":
                    value = json.loads(body)
                    if state["key"] is not None and state["key"] != value["idempotencyKey"]:
                        state["conflict"] = True
                    state["key"] = value["idempotencyKey"]
                elif "/artifacts/" in self.path:
                    key = self.path.rsplit("/", 1)[1]
                    declared = next(item for item in artifact_list if item["key"] == key)
                    if hashlib.sha256(body).hexdigest() != declared["sha256"]:
                        self.send_error(422)
                        return
                    state["uploaded"].add(key)
                elif self.path.endswith("/result"):
                    wt.validate_result(json.loads(body), 4, {item["key"] for item in artifact_list})
                    if state["status"] != "ready":
                        state["status"] = "review"
                elif self.path.endswith("/publish"):
                    if json.loads(body) != {"approved": True}:
                        self.send_error(400)
                        return
                    state["status"] = "ready"
                result = {"id": "test-inspection", "reportId": "test-report", "status": state["status"], "reviewUrl": "https://walkthrough.example/review/test", "shareUrl": "https://walkthrough.example/r/test" if state["status"] == "ready" else None, "password": "share-only-password" if state["status"] == "ready" else None, "artifacts": [{**item, "uploaded": item["key"] in state["uploaded"]} for item in artifact_list]}
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(result).encode())

            do_POST = handle_request
            do_PUT = handle_request

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            args = argparse.Namespace(bundle=self.example / "bundle/bundle.json", api_url=f"http://127.0.0.1:{server.server_port}", publish=False, approved=False)
            try:
                with patch.dict(wt.os.environ, {"WALKTHROUGH_API_KEY": "private-test-key"}):
                    first = wt.publish(args)
                    second = wt.publish(args)
                    args.publish = args.approved = True
                    shared = wt.publish(args)
            finally:
                server.shutdown()
                worker.join()
        self.assertEqual(first["status"], "review")
        self.assertEqual(second["id"], first["id"])
        self.assertEqual(shared["status"], "ready")
        self.assertFalse(state["conflict"])
        self.assertEqual(len([event for event in events if "/artifacts/" in event[1]]), 2)
        self.assertEqual(len([event for event in events if event[1].endswith("/result")]), 3)
        self.assertEqual(len([event for event in events if event[1].endswith("/publish")]), 1)
        self.assertTrue(all(event[2] in {"application/json", "image/jpeg"} for event in events))
        original = (self.example / "synthetic-demo.mp4").read_bytes()
        self.assertTrue(all(event[3] != original for event in events))
        persisted = (self.example / "bundle/delivery.json").read_text()
        self.assertNotIn("private-test-key", persisted)
        self.assertNotIn("share-only-password", persisted)


if __name__ == "__main__":
    unittest.main()

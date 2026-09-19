#!/usr/bin/env python3
"""Generate a clearly synthetic, offline example; never calls the API."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--out", required=True, help="New output folder")
parser.add_argument("--pdf", action="store_true", help="Also render with the current Python runtime's reportlab")
args = parser.parse_args()
target = Path(args.out).resolve()
if target.exists():
    parser.error("Output folder already exists; choose a new path")
if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
    parser.error("This fixture requires ffmpeg and ffprobe")
target.mkdir(parents=True)
source = target / "synthetic-demo.mp4"
subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=10:duration=4", "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", "4", "-c:v", "mpeg4", "-q:v", "5", "-c:a", "aac", str(source)], check=True)
here = Path(__file__).resolve().parent
cli = here.parent / "walkthrough.py"
def run(*arguments):
    subprocess.run([sys.executable, str(cli), *map(str, arguments)], check=True)
run("extract", source, "--timestamps", "1", "2.5", "--out", target / "frames")
shutil.copyfile(here / "property.json", target / "property.json")
result = json.loads((here / "result.json").read_text())
result["transcript"]["durationSec"] = json.loads((target / "frames/frames.json").read_text())["source"]["durationSec"]
(target / "result.json").write_text(json.dumps(result, indent=2) + "\n")
pdf_render = ["--pdf-out", target / "report.pdf"] if args.pdf else []
run("render", "--result", target / "result.json", "--property", target / "property.json", "--frames", target / "frames/frames.json", "--out", target / "report.html", *pdf_render)
pdf_pack = ["--pdf", target / "report.pdf"] if args.pdf else []
run("pack", "--video", source, "--result", target / "result.json", "--property", target / "property.json", "--frames", target / "frames/frames.json", "--harness-name", "synthetic-offline-example", "--out", target / "bundle", *pdf_pack)
run("archive", target / "bundle/bundle.json", "--out", target / "walkthrough-bundle.zip")
print("Offline example complete. No video, audio, report, or credentials were sent to a server.")

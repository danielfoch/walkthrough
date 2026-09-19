#!/usr/bin/env python3
"""Build the public, reproducible Walkthrough harness download from an allowlist."""
import argparse
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "README.md": "integrations/walkthrough/INSTALL.md",
    "integrations/walkthrough/SKILL.md": "integrations/walkthrough/SKILL.md",
    "integrations/walkthrough/walkthrough.py": "integrations/walkthrough/walkthrough.py",
    "integrations/walkthrough/examples/make_example.py": "integrations/walkthrough/examples/make_example.py",
    "integrations/walkthrough/examples/property.json": "integrations/walkthrough/examples/property.json",
    "integrations/walkthrough/examples/result.json": "integrations/walkthrough/examples/result.json",
    "integrations/walkthrough/tests/test_walkthrough.py": "integrations/walkthrough/tests/test_walkthrough.py",
    "docs/harness-api.md": "docs/harness-api.md",
}


def package(destination):
    destination.mkdir(parents=True, exist_ok=True)
    archive = destination / "walkthrough-harness.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as output:
        for target, source in sorted(SOURCES.items()):
            entry = zipfile.ZipInfo("walkthrough-harness/" + target, date_time=(2020, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            entry.compress_type = zipfile.ZIP_DEFLATED
            output.writestr(entry, (ROOT / source).read_bytes(), compresslevel=9)
    (destination / "SKILL.md").write_bytes((ROOT / "integrations/walkthrough/SKILL.md").read_bytes())
    (destination / "README.md").write_bytes((ROOT / "integrations/walkthrough/INSTALL.md").read_bytes())
    return archive


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "public/harness")
    args = parser.parse_args()
    print(package(args.out.resolve()))

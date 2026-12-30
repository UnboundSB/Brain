#!/usr/bin/env python3
"""
@brain/vision setup — install the deps for the Brain's eyes, tier by tier.

The vision sidecar (packages/vision/vision_service.py) parses a screenshot into
structured context ("screen -> context") in two tiers:

  UIA : the foreground window's control tree (buttons / fields / menus with
        role, name, bounding box, center). Accurate, instant, NO models. ~few MB.
  OCR : RapidOCR text + boxes for canvas / terminal windows UIA cannot read.
        Adds ~150-250MB (onnxruntime models).

Tiers:
  --tier lite   UIA only         (uiautomation, mss, pywin32, numpy)
  --tier ocr    lite + RapidOCR  (default)  [+ rapidocr_onnxruntime]
  --tier full   alias for ocr — we deliberately SKIP heavy OmniParser/Florence-2

Usage:
  python scripts/setup_vision.py [--tier lite|ocr|full] [--no-test]
"""

import argparse
import json
import os
import subprocess
import sys

LITE_PKGS = ["uiautomation", "mss", "pywin32", "numpy"]
OCR_PKGS = ["rapidocr_onnxruntime"]

_HERE = os.path.dirname(os.path.abspath(__file__))
VISION_SERVICE = os.path.normpath(os.path.join(_HERE, "..", "packages", "vision", "vision_service.py"))


def run_pip(packages):
    print(f"[setup] pip install: {' '.join(packages)}")
    try:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "--no-input", *packages])
        return True
    except subprocess.CalledProcessError as e:
        print(f"[setup] pip failed: {e}")
        return False


def check_imports(tier):
    mods = ["win32gui", "uiautomation", "mss", "numpy"]
    if tier in ("ocr", "full"):
        mods.append("rapidocr_onnxruntime")
    missing = []
    for m in mods:
        try:
            __import__(m)
            print(f"  [ok]   {m}")
        except Exception as e:  # noqa: BLE001
            missing.append(m)
            print(f"  [MISS] {m}: {e}")
    return missing


def check_sidecar():
    """Spawn the sidecar, ask for `status`, confirm a result comes back."""
    if not os.path.exists(VISION_SERVICE):
        print(f"  [MISS] vision_service.py not found at {VISION_SERVICE}")
        return False
    try:
        proc = subprocess.Popen(
            [sys.executable, "-u", VISION_SERVICE],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        assert proc.stdin and proc.stdout
        proc.stdin.write(json.dumps({"cmd": "status", "id": "setup"}) + "\n")
        proc.stdin.flush()
        line = proc.stdout.readline()
        try:
            proc.stdin.close()
        except Exception:  # noqa: BLE001
            pass
        proc.terminate()
        obj = json.loads(line) if line else {}
        if obj.get("type") == "result" and obj.get("ack") == "setup":
            print(f"  [ok]   sidecar status: tiers={obj.get('tiers')}")
            return True
        print(f"  [MISS] sidecar returned no status result: {(line or '')[:200]}")
        return False
    except Exception as e:  # noqa: BLE001
        print(f"  [MISS] sidecar check failed: {e}")
        return False


def main():
    ap = argparse.ArgumentParser(description="Set up @brain/vision (the Brain's eyes).")
    ap.add_argument("--tier", default="ocr", choices=["lite", "ocr", "full"])
    ap.add_argument("--no-test", action="store_true", help="skip the sidecar smoke test")
    args = ap.parse_args()

    packages = list(LITE_PKGS)
    if args.tier in ("ocr", "full"):
        packages += OCR_PKGS

    print(f"[setup] tier={args.tier}")
    if not run_pip(packages):
        sys.exit(1)

    print("[setup] verifying imports...")
    ok = not check_imports(args.tier)

    if not args.no_test:
        print("[setup] verifying sidecar...")
        ok = check_sidecar() and ok

    if ok:
        print("[setup] done — vision is ready; the node exposes computer.parse_screen.")
        sys.exit(0)
    print("[setup] finished with missing pieces (see above).")
    sys.exit(1)


if __name__ == "__main__":
    main()

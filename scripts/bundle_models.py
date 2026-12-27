#!/usr/bin/env python3
"""
Bundle speech models locally so the Brain body works offline with zero
extra downloads.

Run once:
  python scripts/bundle_models.py

Downloads:
  - faster-whisper tiny model (~39 MB) -> packages/audio/models/
  - Piper en_US-lessac-medium voice (~15 MB) -> packages/audio/voices/

You can edit WHISPER_MODELS / PIPER_VOICES below to grab more languages.
"""

import os
import sys
import urllib.request
from pathlib import Path

_HERE = Path(__file__).resolve().parent.parent
AUDIO_DIR = _HERE / "packages" / "audio"
MODELS_DIR = AUDIO_DIR / "models"
VOICES_DIR = AUDIO_DIR / "voices"

MODELS_DIR.mkdir(parents=True, exist_ok=True)
VOICES_DIR.mkdir(parents=True, exist_ok=True)

WHISPER_MODELS = {
    "tiny": "https://huggingface.co/SYSTRAN/faster-whisper-tiny/resolve/main/model.bin",
    # "base": "https://huggingface.co/SYSTRAN/faster-whisper-base/resolve/main/model.bin",
    # "small": "https://huggingface.co/SYSTRAN/faster-whisper-small/resolve/main/model.bin",
}

PIPER_VOICE_URLS = [
    # Try multiple Piper release URLs; first working one wins
    "https://github.com/rhasspy/piper/releases/download/v1.2.0/en_US-lessac-medium.onnx",
    "https://github.com/rhasspy/piper/releases/download/v1.1.0/en_US-lessac-medium.onnx",
    "https://github.com/rhasspy/piper/releases/download/v1.0.0/en_US-lessac-medium.onnx",
    "https://github.com/rhasspy/piper/releases/download/0.1.0/en_US-lessac-medium.onnx",
]
PIPER_VOICE_JSON_URLS = [
    "https://github.com/rhasspy/piper/releases/download/v1.2.0/en_US-lessac-medium.onnx.json",
    "https://github.com/rhasspy/piper/releases/download/v1.1.0/en_US-lessac-medium.onnx.json",
    "https://github.com/rhasspy/piper/releases/download/v1.0.0/en_US-lessac-medium.onnx.json",
    "https://github.com/rhasspy/piper/releases/download/0.1.0/en_US-lessac-medium.onnx.json",
]


def download(url: str, dest: Path) -> None:
    if dest.exists():
        print(f"[skip] {dest.name} already exists")
        return
    print(f"[download] {dest.name} ...")
    urllib.request.urlretrieve(url, dest)
    print(f"[done] {dest.name} ({dest.stat().st_size / 1_048_576:.1f} MB)")


def download_first_working(urls: list, dest: Path) -> bool:
    """Try each URL until one succeeds. Returns True if any worked."""
    for url in urls:
        try:
            download(url, dest)
            return True
        except Exception as e:
            print(f"[skip] {url} failed: {e}")
            continue
    print(f"[warn] All URLs failed for {dest.name}")
    return False


def main() -> None:
    for name, url in WHISPER_MODELS.items():
        download(url, MODELS_DIR / f"{name}.bin")

    download_first_working(PIPER_VOICE_URLS, VOICES_DIR / "en_US-lessac-medium.onnx")
    download_first_working(PIPER_VOICE_JSON_URLS, VOICES_DIR / "en_US-lessac-medium.onnx.json")

    print("\nBundle complete.")
    print(f"  Models: {MODELS_DIR}")
    print(f"  Voices: {VOICES_DIR}")
    print("\nNow run: python packages/audio/audio_service.py")


if __name__ == "__main__":
    main()

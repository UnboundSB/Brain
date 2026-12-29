# Install `@brain/audio` — bundled, zero-config speech

## Option 1: Bundle everything offline (recommended)

```bash
python scripts/bundle_models.py
```

This downloads once into `packages/audio/models/` and `packages/audio/voices/`.
After that, the audio service works with **zero internet**.

```bash
pip install -r packages/audio/requirements.txt
python packages/audio/audio_service.py
# send: {"cmd":"status"} -> {"tts":true,"stt":true,"bundled":true,...}
```

## Option 2: Zero-install TTS fallback (no model download)

If you don't want to download anything at all, the service falls back to:

- **Windows:** `pyttsx3` (uses Microsoft SAPI voices already on your PC)
- **macOS:** `pyttsx3` (uses `NSSpeechSynthesizer`)
- **Linux:** `espeak-ng` (install via `sudo apt install espeak-ng`)

These are robotic but work instantly with zero model files.

## Requirements

```bash
pip install -r packages/audio/requirements.txt
```

## Protocol (stdin/stdout JSON lines)

See `README.md`.

## Acknowledgments

- **Piper TTS** (rhasspy/piper) — MIT — neural TTS voices
- **faster-whisper** (SYSTRAN/faster-whisper) — MIT — multilingual transcription
- **pyttsx3** (madmaze/pyttsx3) — MIT — zero-install system TTS fallback
- **espeak-ng** (espeak-ng/espeak-ng) — GPL — tiny robotic TTS fallback

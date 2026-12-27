#!/usr/bin/env python3
"""
@nexus/audio — local speech sidecar for the Brain body.

Local, fast, multilingual speech-to-text and text-to-speech.
Communicates over stdin/stdout using JSON lines.

Bundled models live in:
  packages/audio/models/   (faster-whisper .bin files)
  packages/audio/voices/   (Piper .onnx + .onnx.json)

Run `python scripts/bundle_models.py` once to download models offline,
then everything works with zero internet.

Acknowledgments:
  - TTS:  Piper (https://github.com/rhasspy/piper) — MIT
          pyttsx3 (https://github.com/madmaze/pyttsx3) — MIT (zero-install fallback)
          espeak-ng (https://github.com/espeak-ng/espeak-ng) — GPL (tiny fallback)
  - STT:  faster-whisper (https://github.com/SYSTRAN/faster-whisper) — MIT
          whisper.cpp (https://github.com/ggerganov/whisper.cpp) — MIT
"""

import json
import os
import sys
import subprocess
import tempfile
from typing import Optional, Dict, Any, List

# Paths relative to this file
_HERE = os.path.dirname(os.path.abspath(__file__))
_MODELS_DIR = os.path.join(_HERE, "models")
_VOICES_DIR = os.path.join(_HERE, "voices")
_WHISPER_MODEL_SIZE = os.environ.get("WHISPER_MODEL", "tiny")
_DEVICE = os.environ.get("AUDIO_DEVICE", "cpu")
_COMPUTE_TYPE = os.environ.get("AUDIO_COMPUTE", "int8")
_CACHE_DIR = os.path.join(os.path.expanduser("~"), ".cache", "huggingface", "hub", f"models--SYSTRAN--faster-whisper-{_WHISPER_MODEL_SIZE}")


def log(obj: Dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def read_cmd() -> Optional[Dict[str, Any]]:
    line = sys.stdin.readline()
    if not line:
        return None
    line = line.strip()
    if not line:
        return None
    try:
        return json.loads(line)
    except json.JSONDecodeError:
        return {"error": "invalid_json", "raw": line[:200]}


def find_whisper_model() -> Optional[str]:
    """Check if the Whisper model is cached locally (offline ready)."""
    if os.path.isdir(_CACHE_DIR):
        return _WHISPER_MODEL_SIZE  # let faster-whisper use cache
    return None  # not cached yet; will download on first use


def find_piper_voices() -> List[str]:
    voices = []
    if os.path.isdir(_VOICES_DIR):
        for f in sorted(os.listdir(_VOICES_DIR)):
            if f.endswith(".onnx"):
                voices.append(os.path.join(_VOICES_DIR, f))
    return voices


def list_piper_voice_names() -> List[str]:
    return [os.path.basename(v) for v in find_piper_voices()]


def ensure_whisper():
    from faster_whisper import WhisperModel
    return WhisperModel(_WHISPER_MODEL_SIZE, device=_DEVICE, compute_type=_COMPUTE_TYPE)


def ensure_piper():
    from piper.tts import PiperTTS
    return PiperTTS


def cmd_status() -> Dict[str, Any]:
    tts_ok = False
    stt_ok = False
    voices = list_piper_voice_names()

    try:
        ensure_piper()
        tts_ok = True
    except Exception:
        # fallback: pyttsx3 / espeak-ng
        try:
            import pyttsx3  # noqa
            tts_ok = True
        except Exception:
            try:
                subprocess.run(["espeak-ng", "--version"], capture_output=True, check=True)
                tts_ok = True
            except Exception:
                pass

    try:
        ensure_whisper()
        stt_ok = True
    except Exception:
        pass

    return {
        "ok": tts_ok and stt_ok,
        "tts": tts_ok,
        "stt": stt_ok,
        "voices": voices,
        "whisper_model": _WHISPER_MODEL_SIZE,
        "device": _DEVICE,
        "bundled": os.path.isdir(_CACHE_DIR),
    }


def cmd_speak(args: Dict[str, Any]) -> Dict[str, Any]:
    text = args.get("text", "")
    voice = args.get("voice", None)
    lang = args.get("lang", "en")

    if not text:
        return {"ok": False, "error": "text is required"}

    # Try Piper first (neural, bundled)
    voices = find_piper_voices()
    if voices:
        try:
            return _speak_piper(text, voice or voices[0], lang)
        except Exception as e:
            # fall through to pyttsx3
            pass

    # Fallback: pyttsx3 (system voices, zero download)
    try:
        return _speak_pyttsx3(text, lang)
    except Exception as e:
        pass

    # Fallback: espeak-ng CLI
    try:
        return _speak_espeak(text, lang)
    except Exception as e:
        return {"ok": False, "error": f"No TTS backend available. Install piper-tts, pyttsx3, or espeak-ng. Last error: {e}"}


def _speak_piper(text: str, voice_path: str, lang: str) -> Dict[str, Any]:
    from piper.tts import PiperTTS
    import subprocess

    if not os.path.exists(voice_path):
        raise FileNotFoundError(f"Piper voice not found: {voice_path}")

    model = PiperTTS.load(voice_path)
    tmp_wav = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp_wav.close()

    try:
        try:
            model.synthesize(text, tmp_wav.name)
        except AttributeError:
            model.save_wav(text, tmp_wav.name)

        if sys.platform == "win32":
            subprocess.run(
                ["powershell", "-c", f"(New-Object Media.SoundPlayer '{tmp_wav.name}').PlaySync()"],
                check=False,
            )
        elif sys.platform == "darwin":
            subprocess.run(["afplay", tmp_wav.name], check=False)
        else:
            subprocess.run(["aplay", tmp_wav.name], check=False)

        return {"ok": True, "cmd": "speak", "captions": text, "voice": os.path.basename(voice_path), "backend": "piper"}
    finally:
        try:
            os.unlink(tmp_wav.name)
        except Exception:
            pass


def _speak_pyttsx3(text: str, lang: str) -> Dict[str, Any]:
    import pyttsx3

    engine = pyttsx3.init()
    # Try to set a voice matching lang if available
    voices = engine.getProperty("voices")
    for v in voices or []:
        v_langs = getattr(v, "languages", []) or []
        if any(lang.split("-")[0].lower() in str(vl).lower() for vl in v_langs):
            engine.setProperty("voice", v.id)
            break

    engine.say(text)
    engine.runAndWait()
    engine.stop()

    return {"ok": True, "cmd": "speak", "captions": text, "voice": "system", "backend": "pyttsx3"}


def _speak_espeak(text: str, lang: str) -> Dict[str, Any]:
    subprocess.run(["espeak-ng", "-v", lang.split("-")[0], text], check=True)
    return {"ok": True, "cmd": "speak", "captions": text, "voice": "espeak-ng", "backend": "espeak-ng"}


def cmd_listen(args: Dict[str, Any]) -> None:
    lang = args.get("lang", "auto")
    stream = args.get("stream", True)

    try:
        model = ensure_whisper()
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": str(e)})
        return

    try:
        import pyaudio  # type: ignore
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": f"pyaudio not installed: {e}. Run: pip install pyaudio"})
        return

    CHUNK = 1024
    FORMAT = pyaudio.paInt16
    CHANNELS = 1
    RATE = 16000

    p = pyaudio.PyAudio()
    stream_in = p.open(format=FORMAT, channels=CHANNELS, rate=RATE, input=True, frames_per_buffer=CHUNK)

    log({"type": "status", "cmd": "listen", "message": "streaming started", "lang": lang, "bundled": os.path.isdir(_CACHE_DIR)})

    try:
        buffer = b""
        while True:
            data = stream_in.read(CHUNK, exception_on_overflow=False)
            buffer += data

            if len(buffer) >= RATE * 2:
                audio_bytes = buffer
                buffer = b""

                import numpy as np
                audio_np = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0

                segments, info = model.transcribe(
                    audio_np,
                    language=None if lang == "auto" else lang,
                    beam_size=1,
                    vad_filter=True,
                )
                for seg in segments:
                    text = seg.text.strip()
                    if not text:
                        continue
                    log({
                        "type": "caption",
                        "text": text,
                        "final": False,
                        "lang": info.language,
                        "start": seg.start,
                        "end": seg.end,
                    })
    except KeyboardInterrupt:
        pass
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": str(e)})
    finally:
        stream_in.stop_stream()
        stream_in.close()
        p.terminate()
        log({"type": "status", "cmd": "listen", "message": "streaming stopped"})


def main() -> None:
    log({"type": "status", "cmd": "boot", "message": "audio service ready"})

    while True:
        cmd = read_cmd()
        if cmd is None:
            break

        if "error" in cmd and cmd["error"] == "invalid_json":
            log(cmd)
            continue

        action = cmd.get("cmd")

        if action == "status":
            log({"type": "result", "cmd": "status", **cmd_status()})

        elif action == "speak":
            result = cmd_speak(cmd)
            log({"type": "result", "cmd": "speak", **result})

        elif action == "listen":
            cmd_listen(cmd)
            break

        elif action == "voices":
            log({"type": "result", "cmd": "voices", "voices": list_piper_voice_names()})

        else:
            log({"type": "error", "cmd": action, "error": f"unknown command: {action}"})


if __name__ == "__main__":
    main()

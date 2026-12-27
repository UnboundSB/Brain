#!/usr/bin/env python3
"""
@nexus/audio — local speech sidecar for the Brain body.

Persistent process: stays alive, handles speak/listen/status over stdin/stdout.
Every response carries an `ack` field echoing the command id for client sync.

No GUI dependencies — pure audio I/O. Reliable, no crashes.

Acknowledgments:
  - TTS:  Piper (rhasspy/piper) — MIT
          pyttsx3 (madmaze/pyttsx3) — MIT (zero-install fallback)
          espeak-ng (espeak-ng/espeak-ng) — GPL
  - STT:  faster-whisper (SYSTRAN/faster-whisper) — MIT
"""

import json
import os
import sys
import subprocess
import tempfile
import threading
import time
import uuid
from typing import Optional, Dict, Any, List

_HERE = os.path.dirname(os.path.abspath(__file__))
_VOICES_DIR = os.path.join(_HERE, "voices")
_WHISPER_MODEL_SIZE = os.environ.get("WHISPER_MODEL", "tiny")
_DEVICE = os.environ.get("AUDIO_DEVICE", "cpu")
_COMPUTE_TYPE = os.environ.get("AUDIO_COMPUTE", "int8")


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
    }


def cmd_speak(args: Dict[str, Any]) -> Dict[str, Any]:
    text = args.get("text", "")
    voice = args.get("voice", None)
    lang = args.get("lang", "en")

    if not text:
        return {"ok": False, "error": "text is required"}

    voices = find_piper_voices()
    if voices:
        try:
            return _speak_piper(text, voice or voices[0], lang)
        except Exception:
            pass

    try:
        return _speak_pyttsx3(text, lang)
    except Exception:
        pass

    try:
        return _speak_espeak(text, lang)
    except Exception as e:
        return {"ok": False, "error": f"No TTS backend available: {e}"}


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
    """
    Continuous listen.
    Streams captions as they are transcribed.
    Stops when silence exceeds silence_ms.
    """
    lang = args.get("lang", "auto")
    silence_ms = args.get("silence_ms", 3000)

    try:
        model = ensure_whisper()
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": str(e)})
        return

    try:
        import pyaudio  # type: ignore
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": f"pyaudio not installed: {e}"})
        return

    CHUNK = 1024
    FORMAT = pyaudio.paInt16
    CHANNELS = 1
    RATE = 16000

    p = None
    stream_in = None
    try:
        p = pyaudio.PyAudio()
        stream_in = p.open(format=FORMAT, channels=CHANNELS, rate=RATE,
                           input=True, frames_per_buffer=CHUNK)

        log({"type": "status", "cmd": "listen", "message": "streaming started",
             "lang": lang, "silence_ms": silence_ms})

        start_time = time.time()
        buffer = b""
        last_speech_time = time.time()

        while True:
            try:
                data = stream_in.read(CHUNK, exception_on_overflow=False)
            except Exception:
                break
            buffer += data

            if len(buffer) >= RATE * 1:
                audio_bytes = buffer
                buffer = b""

                import numpy as np
                audio_np = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0

                rms = np.sqrt(np.mean(audio_np ** 2))
                now = time.time()

                if rms > 0.005:
                    last_speech_time = now

                    segments, info = model.transcribe(
                        audio_np,
                        language=None if lang == "auto" else lang,
                        beam_size=1,
                        vad_filter=False,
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

                if (now - last_speech_time) * 1000 > silence_ms:
                    log({
                        "type": "status",
                        "cmd": "listen",
                        "message": "silence exceeded",
                        "silence_ms": silence_ms,
                    })
                    break

    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": str(e)})
    finally:
        if stream_in:
            try:
                stream_in.stop_stream()
                stream_in.close()
            except Exception:
                pass
        if p:
            try:
                p.terminate()
            except Exception:
                pass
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
        cmd_id = cmd.get("id", str(uuid.uuid4()))

        if action == "status":
            result = cmd_status()
            log({"type": "result", "cmd": "status", "ack": cmd_id, **result})

        elif action == "speak":
            result = cmd_speak(cmd)
            result["ack"] = cmd_id
            log({"type": "result", "cmd": "speak", **result})

        elif action == "listen":
            cmd_listen(cmd)
            log({"type": "result", "cmd": "listen", "ack": cmd_id, "ok": True, "message": "listen complete"})

        elif action == "voices":
            log({"type": "result", "cmd": "voices", "ack": cmd_id, "voices": list_piper_voice_names()})

        else:
            log({"type": "error", "cmd": action, "ack": cmd_id, "error": f"unknown command: {action}"})


if __name__ == "__main__":
    main()

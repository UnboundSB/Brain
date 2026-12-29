#!/usr/bin/env python3
"""
@brain/audio — local speech sidecar for the Brain body.

Persistent process: stays alive, handles speak/listen/status over stdin/stdout.
Every response carries an `ack` field echoing the command id for client sync.
No GUI dependencies in this process — the optional caption overlay runs in a
separate process so a Tk failure can never take down audio I/O.

Acknowledgments:
  - TTS:  Piper (rhasspy/piper) — MIT
          pyttsx3 (madmaze/pyttsx3) — MIT (zero-install fallback)
          espeak-ng (espeak-ng/espeak-ng) — GPL
  - STT:  faster-whisper (SYSTRAN/faster-whisper) — MIT
"""

import collections
import json
import os
import subprocess
import sys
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
    line = None
    try:
        line = sys.stdin.readline()
    except Exception:
        # stdin broke — keep the current command going, then exit main loop.
        return None
    if not line:
        # stdin closed — stop waiting.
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


_WHISPER_MODEL = None
_WHISPER_LOCK = threading.Lock()


def ensure_whisper():
    """Load Whisper once and keep it warm for the life of this process."""
    global _WHISPER_MODEL
    if _WHISPER_MODEL is not None:
        return _WHISPER_MODEL
    with _WHISPER_LOCK:
        if _WHISPER_MODEL is None:
            from faster_whisper import WhisperModel
            _WHISPER_MODEL = WhisperModel(_WHISPER_MODEL_SIZE, device=_DEVICE, compute_type=_COMPUTE_TYPE)
    return _WHISPER_MODEL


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
        "uptime_ms": round((time.time() - _START_TIME) * 1000, 0),
    }


_START_TIME = time.time()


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


class CaptionOverlay:
    """
    Client for caption_overlay.py (separate Tk process).

    Every call is best-effort: if the overlay can't start or dies, audio
    capture continues untouched.
    """

    def __init__(self) -> None:
        self._proc: Optional[subprocess.Popen] = None
        self._lock = threading.Lock()

    def start(self) -> None:
        with self._lock:
            if self._proc is not None and self._proc.poll() is None:
                return
            script = os.path.join(_HERE, "caption_overlay.py")
            if not os.path.exists(script):
                self._proc = None
                return
            try:
                kwargs: Dict[str, Any] = {}
                if sys.platform == "win32":
                    kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
                self._proc = subprocess.Popen(
                    [sys.executable, script],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    text=True,
                    encoding="utf-8",
                    bufsize=1,
                    **kwargs,
                )
            except Exception:
                self._proc = None

    def _send(self, obj: Dict[str, Any]) -> None:
        proc = self._proc
        if proc is None or proc.poll() is not None:
            return
        try:
            assert proc.stdin is not None
            proc.stdin.write(json.dumps(obj, ensure_ascii=False) + "\n")
            proc.stdin.flush()
        except Exception:
            pass

    def show(self) -> None:
        self.start()
        self._send({"cmd": "show"})

    def status(self, text: str) -> None:
        self._send({"cmd": "status", "text": text})

    def caption(self, text: str, final: bool = False) -> None:
        self._send({"cmd": "caption", "text": text, "final": bool(final)})

    def close(self) -> None:
        with self._lock:
            proc = self._proc
            self._proc = None
            if proc is None:
                return
            try:
                if proc.stdin is not None:
                    if proc.poll() is None:
                        proc.stdin.write('{"cmd": "hide"}\n')
                        proc.stdin.flush()
                    proc.stdin.close()
            except Exception:
                pass
            try:
                proc.wait(timeout=1.5)
            except Exception:
                try:
                    proc.terminate()
                except Exception:
                    pass


def _transcribe_pcm(model: Any, pcm_bytes: bytes, lang: str):
    """Transcribe raw 16 kHz mono int16 PCM. Returns (text, info)."""
    import numpy as np

    audio_np = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    if audio_np.size < 1600:  # under 0.1s — nothing useful to decode
        return "", None
    segments, info = model.transcribe(
        audio_np,
        language=None if lang in (None, "", "auto") else lang,
        beam_size=1,
        vad_filter=False,
        condition_on_previous_text=False,
    )
    parts: List[str] = []
    for seg in segments:
        text = (seg.text or "").strip()
        if text:
            parts.append(text)
    return " ".join(parts).strip(), info


def cmd_listen(args: Dict[str, Any]) -> None:
    """
    Listen for one utterance, with live partial captions.

    Flow:
      1. Show caption bar immediately (separate process).
      2. Load Whisper model, open mic.
      3. Emit `mic_ready` status as soon as the mic stream is live.
      4. Detect speech by RMS; transcribe growing utterance periodically for
         live captions; finalize when silence exceeds `silence_ms` or the max
         duration is reached.
    """
    lang = str(args.get("lang", "auto"))
    # After speech: stop once the user has been quiet this long.
    silence_ms = float(args.get("silence_ms", args.get("silenceMs", 3000)))
    # Before the first word: wait this long for the user to start talking.
    initial_silence_ms = float(args.get("initial_silence_ms", args.get("initialSilenceMs", 30000)))
    rms_threshold = float(args.get("rms_threshold", args.get("rmsThreshold", 0.008)))
    duration_ms = float(args.get("duration_ms", args.get("durationMs", 60000)))
    # Safety ceiling only — normally we stop after `silence_ms` of silence.
    max_seconds = max(2.0, min(duration_ms / 1000.0, 120.0))

    overlay = CaptionOverlay()
    overlay.show()
    overlay.status("Opening microphone…")

    log({"type": "status", "cmd": "listen", "message": "starting",
         "lang": lang, "silence_ms": silence_ms,
         "initial_silence_ms": initial_silence_ms,
         "max_ms": round(max_seconds * 1000)})

    try:
        import numpy as np  # type: ignore
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": f"numpy not installed: {e}"})
        overlay.close()
        return

    # Load Whisper in the background so the mic can open and capture
    # immediately — the first word is never missed while the model loads.
    model_holder: Dict[str, Any] = {"model": None, "error": None, "ready": threading.Event()}

    def _load_model() -> None:
        try:
            model_holder["model"] = ensure_whisper()
        except Exception as e:
            model_holder["error"] = str(e)
        finally:
            model_holder["ready"].set()

    threading.Thread(target=_load_model, daemon=True, name="whisper-loader").start()

    try:
        import pyaudio  # type: ignore
    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": f"pyaudio not installed: {e}"})
        overlay.close()
        return

    CHUNK = 1024
    FORMAT = pyaudio.paInt16
    CHANNELS = 1
    RATE = 16000
    CHUNK_SEC = CHUNK / RATE

    p = None
    stream_in = None
    total_captions = 0
    final_text = ""
    model_error_logged_box = [False]

    try:
        p = pyaudio.PyAudio()
        stream_in = p.open(format=FORMAT, channels=CHANNELS, rate=RATE,
                           input=True, frames_per_buffer=CHUNK)

        overlay.status("MIC ACTIVE — speak now")
        log({
            "type": "status",
            "cmd": "listen",
            "message": "mic_ready",
            "mic": "active",
            "lang": lang,
            "max_ms": round(max_seconds * 1000),
        })
        log({
            "type": "status",
            "cmd": "listen",
            "message": "streaming started",
            "lang": lang,
            "silence_ms": silence_ms,
            "initial_silence_ms": initial_silence_ms,
            "rms_threshold": rms_threshold,
            "max_ms": round(max_seconds * 1000),
        })

        t_start = time.time()
        mic_open_time = t_start
        MIN_VOICED_CHUNKS = 5  # ~0.32s of voiced audio — ignores clicks/pops
        preroll: "collections.deque[bytes]" = collections.deque(maxlen=4)
        speech_chunks: List[bytes] = []
        speech_started = False
        speech_start_time: Optional[float] = None
        last_speech_time: Optional[float] = None
        last_voice_len = 0
        voiced_chunks = 0
        last_partial_at = 0.0
        last_partial_text = ""

        def finalize() -> None:
            nonlocal total_captions, final_text, speech_started
            if not speech_chunks or last_voice_len == 0 or voiced_chunks < MIN_VOICED_CHUNKS:
                speech_started = False
                return
            pcm = b"".join(speech_chunks[: min(len(speech_chunks), last_voice_len + 4)])
            # The model may still be loading if the user started talking
            # immediately; wait for it only now that the utterance is complete.
            if not model_holder["ready"].is_set():
                overlay.status("MIC ACTIVE — transcribing…")
                model_holder["ready"].wait(timeout=30.0)
            if model_holder["error"]:
                log({"type": "error", "cmd": "listen", "error": f"whisper load failed: {model_holder['error']}"})
                speech_started = False
                return
            model = model_holder["model"]
            if model is None:
                log({"type": "error", "cmd": "listen", "error": "whisper model not ready"})
                speech_started = False
                return
            try:
                text, info = _transcribe_pcm(model, pcm, lang)
            except Exception as e:
                log({"type": "error", "cmd": "listen", "error": f"transcribe failed: {e}"})
                text, info = "", None
            if not text and last_partial_text:
                text = last_partial_text
            if text:
                final_text = text
                total_captions += 1
                overlay.caption(text, final=True)
                log({
                    "type": "caption",
                    "text": text,
                    "final": True,
                    "lang": getattr(info, "language", None) if info else None,
                    "speech_ms": round(
                        max(0.0, (last_speech_time or 0.0) - (speech_start_time or 0.0)) * 1000
                    ),
                })
            speech_started = False

        while True:
            now = time.time()
            if now - t_start >= max_seconds:
                if speech_started:
                    finalize()
                log({
                    "type": "status",
                    "cmd": "listen",
                    "message": "max_duration_reached",
                    "max_ms": round(max_seconds * 1000),
                    "total_captions": total_captions,
                    "text": final_text,
                })
                break

            try:
                data = stream_in.read(CHUNK, exception_on_overflow=False)
            except Exception as e:
                log({"type": "error", "cmd": "listen", "error": f"mic read failed: {e}"})
                break
            if not data:
                continue

            audio_np = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
            rms = float(np.sqrt(np.mean(audio_np ** 2))) if audio_np.size else 0.0
            now = time.time()
            is_speech = rms >= rms_threshold

            if is_speech:
                if not speech_started:
                    speech_started = True
                    speech_start_time = now
                    # Keep only the very end of the preroll so the onset isn't cut.
                    speech_chunks = list(preroll)[-2:]
                    voiced_chunks = 0
                    last_voice_len = 0
                    last_partial_at = 0.0
                    last_partial_text = ""
                    log({
                        "type": "status",
                        "cmd": "listen",
                        "message": "speech_started",
                        "rms": round(rms, 4),
                    })
                speech_chunks.append(data)
                voiced_chunks += 1
                last_voice_len = len(speech_chunks)
                last_speech_time = now

                if voiced_chunks == MIN_VOICED_CHUNKS:
                    overlay.status("MIC ACTIVE — hearing you…")

                # Partial captions once enough voiced audio exists; first one
                # fires as soon as ~0.45s has been captured, then every ~1.2s.
                if voiced_chunks * CHUNK_SEC >= 0.45 and (now - last_partial_at) >= 1.2:
                    last_partial_at = now
                    model = model_holder["model"]
                    if model is None:
                        # Still loading on the first utterance — audio keeps
                        # accumulating; partials appear as soon as it's ready.
                        if model_holder["error"] and not model_error_logged_box[0]:
                            model_error_logged_box[0] = True
                            log({"type": "error", "cmd": "listen", "error": f"whisper load failed: {model_holder['error']}"})
                    else:
                        # Partial captions only need the recent tail so long
                        # utterances stay responsive; the final pass sees it all.
                        max_partial_chunks = int(8.0 / CHUNK_SEC)
                        start_idx = max(0, last_voice_len - max_partial_chunks)
                        pcm = b"".join(speech_chunks[start_idx : min(len(speech_chunks), last_voice_len + 2)])
                        try:
                            text, info = _transcribe_pcm(model, pcm, lang)
                        except Exception:
                            text, info = "", None
                        if text and start_idx > 0:
                            text = "… " + text
                        if text and text != last_partial_text:
                            last_partial_text = text
                            overlay.caption(text, final=False)
                            log({
                                "type": "caption",
                                "text": text,
                                "final": False,
                                "lang": getattr(info, "language", None) if info else None,
                            })
            else:
                if speech_started:
                    speech_chunks.append(data)
                    if last_speech_time is not None and (now - last_speech_time) * 1000 >= silence_ms:
                        if voiced_chunks < MIN_VOICED_CHUNKS:
                            # Short click/pop — reset and keep listening.
                            speech_started = False
                            speech_chunks = []
                            last_voice_len = 0
                            voiced_chunks = 0
                            last_partial_text = ""
                            overlay.status("MIC ACTIVE — speak now")
                            log({
                                "type": "status",
                                "cmd": "listen",
                                "message": "noise_ignored",
                                "silence_ms": silence_ms,
                            })
                            continue
                        finalize()
                        log({
                            "type": "status",
                            "cmd": "listen",
                            "message": "silence exceeded",
                            "silence_ms": silence_ms,
                            "total_speech_ms": round(
                                max(0.0, (last_speech_time - (speech_start_time or 0.0)) * 1000)
                            ),
                            "total_captions": total_captions,
                            "text": final_text,
                        })
                        break
                else:
                    preroll.append(data)
                    # Never heard a first word — give up after initial_silence_ms.
                    if (now - mic_open_time) * 1000 >= initial_silence_ms:
                        log({
                            "type": "status",
                            "cmd": "listen",
                            "message": "silence exceeded",
                            "silence_ms": initial_silence_ms,
                            "total_speech_ms": 0,
                            "total_captions": total_captions,
                            "text": "",
                        })
                        break

    except Exception as e:
        log({"type": "error", "cmd": "listen", "error": str(e)})
    finally:
        overlay.close()
        if stream_in is not None:
            try:
                stream_in.stop_stream()
                stream_in.close()
            except Exception:
                pass
        if p is not None:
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

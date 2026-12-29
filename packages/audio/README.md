# `@brain/audio` — local speech sidecar for the Brain body

Local, fast, multilingual speech-to-text and text-to-speech for the Brain agent body.

**Why Python, not Node:** JavaScript has no production-grade local multilingual TTS. The browser Web Speech API is cloud-dependent and OS-locked. Python gives us real-time Whisper transcription and Piper neural TTS running entirely on CPU, offline.

## Stack (acknowledged)

| Component | Project | License | Role |
|-----------|---------|---------|------|
| **Piper TTS** | https://github.com/rhasspy/piper | MIT | Fast local neural text-to-speech, 20+ languages, runs on CPU in real time |
| **faster-whisper** | https://github.com/SYSTRAN/faster-whisper | MIT | CTranslate2 Whisper implementation for live multilingual transcription |
| **whisper.cpp** | https://github.com/ggerganov/whisper.cpp | MIT | Alternative STT backend if needed |

These projects are **not** part of this repository. They are dependencies you install separately. See `INSTALL.md` for setup.

## Usage

Run as a sidecar process that the Brain node spawns. Communicates over stdin/stdout with JSON lines.

```bash
python packages/audio/audio_service.py
```

### Protocol (stdin → stdout, JSON lines)

**Command: speak**
```json
{"cmd": "speak", "text": "Hello world", "lang": "en", "voice": "en_US-lessac-medium.onnx"}
```
Response:
```json
{"type": "result", "cmd": "speak", "ok": true, "captions": "Hello world"}
```

**Command: listen**
```json
{"cmd": "listen", "lang": "auto", "stream": true}
```
Response (streamed):
```json
{"type": "caption", "text": "Hello", "final": false, "lang": "en"}
{"type": "caption", "text": "Hello world", "final": true, "lang": "en"}
```

**Command: status**
```json
{"cmd": "status"}
```
Response:
```json
{"type": "result", "cmd": "status", "ok": true, "tts": true, "stt": true, "languages": ["en","es","fr",...]}
```

## Install

See `INSTALL.md`.

## Security

Audio input/output happens only on the local machine. No audio is sent to any cloud service. Captions are text derived locally from audio.

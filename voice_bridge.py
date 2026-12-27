#!/usr/bin/env python3
"""
Voice bridge for the Brain.

You speak locally (mic → STT), paste the text here, I respond in text,
you speak my response back locally (TTS → speakers).

Runs alongside your local audio service. You drive the conversation:
1. You speak → your local STT → you paste text here
2. I respond in text
3. You paste my response → your local TTS → you hear it

Usage:
  python voice_bridge.py

Or import:
  from voice_bridge import VoiceBridge
  bridge = VoiceBridge()
  response = bridge.reply("what you spoke")
"""

import json
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Optional, List

AUDIO_SCRIPT = Path("packages/audio/audio_service.py").resolve()


class VoiceBridge:
    """
    Text bridge between you and your local audio service.
    You provide the spoken text (from your local STT), I respond,
    you speak my response (via your local TTS).
    """

    def __init__(self, lang: str = "en"):
        self.lang = lang
        self._proc: Optional[subprocess.Popen] = None
        self._reader_thread: Optional[threading.Thread] = None
        self._responses: List[dict] = []
        self._response_lock = threading.Lock()
        self._pending: Dict[str, dict] = {}
        self._pending_lock = threading.Lock()
        self._started = False

    def start(self) -> bool:
        """Launch the local audio service (for local TTS/STT)."""
        try:
            self._proc = subprocess.Popen(
                ["python", "-u", str(AUDIO_SCRIPT)],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                bufsize=1,
            )
        except Exception as e:
            print(f"Failed to start audio service: {e}")
            return False

        self._reader_thread = threading.Thread(target=self._read_stdout, daemon=True)
        self._reader_thread.start()

        # Wait for boot
        deadline = time.time() + 10
        while time.time() < deadline:
            responses = self._drain()
            for r in responses:
                if r.get("type") == "status" and r.get("cmd") == "boot":
                    self._started = True
                    print("Voice bridge ready. Local TTS/STT available.")
                    return True
            time.sleep(0.05)

        print("Audio service did not boot. Text-only mode available.")
        return False

    def stop(self):
        if self._proc and self._proc.stdin:
            try:
                self._proc.stdin.close()
            except Exception:
                pass
        if self._proc:
            try:
                self._proc.terminate()
                self._proc.wait(timeout=5)
            except Exception:
                try:
                    self._proc.kill()
                except Exception:
                    pass

    def _send(self, obj: dict):
        if not self._started or not self._proc or not self._proc.stdin:
            raise RuntimeError("Audio service not running")
        self._proc.stdin.write(json.dumps(obj) + "\n")
        self._proc.stdin.flush()

    def _read_stdout(self):
        assert self._proc and self._proc.stdout
        for line in self._proc.stdout:
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            with self._response_lock:
                self._responses.append(obj)
            ack_id = obj.get("ack")
            if ack_id:
                with self._pending_lock:
                    self._pending[ack_id] = obj

    def _drain(self) -> List[dict]:
        with self._response_lock:
            responses = list(self._responses)
            self._responses.clear()
        return responses

    def _request(
        self,
        cmd: dict,
        expect_cmd: Optional[str] = None,
        timeout: float = 30.0,
    ) -> List[dict]:
        cmd_id = str(uuid.uuid4())
        cmd["id"] = cmd_id

        self._drain()
        try:
            self._send(cmd)
        except (OSError, BrokenPipeError, RuntimeError):
            return []

        deadline = time.time() + timeout
        while time.time() < deadline:
            with self._pending_lock:
                result = self._pending.pop(cmd_id, None)
            if result:
                return [result]
            time.sleep(0.05)

        return []

    # ------------------------------------------------------------------ #
    # You speak → I respond
    # ------------------------------------------------------------------ #
    def reply(self, user_spoke_text: str) -> str:
        """
        You give me what you spoke (from your local STT).
        I respond with text (you speak it back via your local TTS).
        """
        # Simple brain logic — replace with real planner later
        t = user_spoke_text.lower()

        if any(w in t for w in ["bye", "goodbye", "exit", "stop"]):
            return "Goodbye! I'll be here when you need me."

        if "hello" in t or "hi" in t:
            return "Hello! I'm your Brain body. I can see your screen, move your mouse, run commands, and speak to you. What would you like me to do?"

        if "mouse" in t:
            return "I can move your mouse and click. Try saying 'bottom left' or 'circle'."

        if "bottom left" in t:
            return "Moving to bottom left now."

        if "circle" in t:
            return "I can move your mouse in a circle."

        if "speak" in t or "say" in t:
            return "I can say anything. What would you like me to say?"

        return f"I heard: '{user_spoke_text}'. I'm still learning — try asking me to move your mouse or speak something."

    # ------------------------------------------------------------------ #
    # Local TTS (optional — speak my response on your machine)
    # ------------------------------------------------------------------ #
    def speak_locally(self, text: str) -> bool:
        """Send text to your local audio service for TTS playback."""
        responses = self._request(
            {"cmd": "speak", "text": text, "lang": self.lang},
            expect_cmd="speak",
            timeout=20,
        )
        ok = any(r.get("cmd") == "speak" and r.get("ok") for r in responses)
        return ok

    # ------------------------------------------------------------------ #
    # Local STT (optional — hear you on your machine)
    # ------------------------------------------------------------------ #
    def listen_locally(self, duration_ms: int = 6000) -> Optional[str]:
        """
        Open your local mic window, transcribe what you say,
        return the text.
        """
        responses = self._request(
            {"cmd": "listen", "lang": self.lang, "durationMs": duration_ms},
            expect_cmd="listen",
            timeout=duration_ms / 1000 + 8,
        )

        captions = [
            r["text"]
            for r in responses
            if r.get("type") == "caption" and r.get("final")
        ]
        text = " ".join(captions).strip()
        return text if text else None


def run_cli():
    """Simple CLI: you paste what you spoke, I respond, you speak it back."""
    bridge = VoiceBridge()
    bridge.start()

    print("\n" + "=" * 50)
    print("  BRAIN VOICE BRIDGE")
    print("=" * 50)
    print()
    print("How it works:")
    print("  1. You speak locally → your STT transcribes → you paste here")
    print("  2. I respond in text")
    print("  3. You paste my response → your local TTS speaks it")
    print()
    print("Type your spoken text, or 'bye' to exit.\n")

    try:
        while True:
            user_text = input("[You spoke]: ").strip()
            if not user_text:
                continue

            if any(w in user_text.lower() for w in ["bye", "goodbye", "exit", "stop"]):
                print("[Brain]: Goodbye!")
                break

            reply = bridge.reply(user_text)
            print(f"[Brain]: {reply}")

            # Optional: speak it on your local machine
            try:
                bridge.speak_locally(reply)
            except Exception as e:
                print(f"[Local TTS skipped: {e}]")

    except KeyboardInterrupt:
        print("\nExiting.")
    finally:
        bridge.stop()


if __name__ == "__main__":
    run_cli()

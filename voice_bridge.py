#!/usr/bin/env python3
"""
Voice bridge for the Brain body — any agent can speak and hear.

Usage as a module:
  from voice_bridge import VoiceBridge
  bridge = VoiceBridge()
  bridge.start()
  bridge.say("Hello from the agent")
  text = bridge.listen()  # continuous listen, returns transcribed text
  bridge.stop()

Or inject text as if it were spoken input:
  bridge.inject("move my mouse to bottom left")
  reply = bridge.think(text)  # your agent logic
  bridge.say(reply)
"""

import json
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Optional, List, Callable

AUDIO_SCRIPT = Path("packages/audio/audio_service.py").resolve()


class VoiceBridge:
    """
    Voice bridge for any agent.

    say(text)     -> speak through local TTS
    listen()      -> continuous listen, return transcribed text
    inject(text)  -> inject text as if it was spoken input (for agent use)
    converse()    -> full voice loop: listen -> think -> speak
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
        self._on_caption: Optional[Callable[[str], None]] = None

    # ------------------------------------------------------------------ #
    # Lifecycle
    # ------------------------------------------------------------------ #
    def start(self) -> bool:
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

        print("Audio service did not boot.")
        self.stop()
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

    # ------------------------------------------------------------------ #
    # Communication
    # ------------------------------------------------------------------ #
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
    # Public API — Voice
    # ------------------------------------------------------------------ #
    def say(self, text: str) -> bool:
        """Speak text through the computer's speakers. Blocks until done."""
        responses = self._request(
            {"cmd": "speak", "text": text, "lang": self.lang},
            expect_cmd="speak",
            timeout=30,
        )
        ok = any(r.get("cmd") == "speak" and r.get("ok") for r in responses)
        if ok:
            print(f"[Brain speaks]: {text}")
        return ok

    def listen(self, silence_ms: int = 3000) -> Optional[str]:
        """
        Continuous listen. Streams text output as heard.
        Stops when silence exceeds silence_ms (default 3 seconds).
        Returns the final transcribed text.
        """
        responses = self._request(
            {"cmd": "listen", "lang": self.lang, "silence_ms": silence_ms},
            expect_cmd="listen",
            timeout=60.0,
        )

        with self._response_lock:
            all_responses = list(self._responses)
            self._responses.clear()

        captions = [
            r["text"]
            for r in all_responses
            if r.get("type") == "caption" and r.get("text")
        ]
        text = " ".join(captions).strip()
        if text:
            print(f"[You said]: {text}")
        return text if text else None

    # ------------------------------------------------------------------ #
    # Public API — Agent text injection (the key method)
    # ------------------------------------------------------------------ #
    def inject(self, text: str) -> str:
        """
        Inject text as if it were spoken input.
        The agent uses this when it receives text from any source
        (user paste, another agent, file, network) and wants to treat
        it as voice input.
        Returns the agent's reply (via think).
        """
        print(f"[Agent injected]: {text}")
        reply = self.think(text)
        self.say(reply)
        return reply

    def think(self, text: str) -> str:
        """
        Agent thinking — replace with your real planner/logic.
        Returns a text response.
        """
        return _default_brain(text)

    # ------------------------------------------------------------------ #
    # Convenience: full voice loop
    # ------------------------------------------------------------------ #
    def converse(self, on_user_text: Optional[Callable[[str], str]] = None,
                 silence_ms: int = 3000):
        """
        Full voice loop:
          1. Listen continuously (streams text as heard)
          2. When silence detected, process the text
          3. Speak the response
          4. Repeat until user says 'bye'
        """
        if on_user_text is None:
            on_user_text = self.think

        print("\n" + "=" * 50)
        print("  BRAIN VOICE — CONTINUOUS LISTEN")
        print("=" * 50)
        print("Speak anytime. 3 seconds of silence = I respond.")
        print("Say 'bye' to exit.\n")

        try:
            while True:
                text = self.listen(silence_ms=silence_ms)
                if not text:
                    continue

                print(f"[You]: {text}")

                if any(w in text.lower() for w in ["bye", "goodbye", "exit", "stop"]):
                    self.say("Goodbye!")
                    break

                reply = on_user_text(text)
                self.say(reply)

        except KeyboardInterrupt:
            print("\nExiting voice loop.")
        finally:
            self.stop()


def _default_brain(user_text: str) -> str:
    """Simple brain logic — replace with your real planner."""
    t = user_text.lower()
    if "hello" in t or "hi" in t:
        return "Hello! I'm your Brain body. I can see your screen, move your mouse, run commands, and speak to you."
    if "mouse" in t:
        return "I can move your mouse and click. Try saying 'bottom left' or 'circle'."
    if "bottom left" in t:
        return "Moving to bottom left now."
    if "circle" in t:
        return "I can move your mouse in a circle."
    if "speak" in t or "say" in t:
        return "I can say anything. What would you like me to say?"
    return f"I heard: '{user_text}'. I'm still learning — try asking me to move your mouse or speak something."


def run_cli():
    bridge = VoiceBridge()
    if not bridge.start():
        return

    try:
        bridge.converse()
    finally:
        bridge.stop()


if __name__ == "__main__":
    run_cli()

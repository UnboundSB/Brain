#!/usr/bin/env python3
"""
Live voice bridge — simple, reliable.
Starts audio service as subprocess, speaks and listens.
"""

import json
import subprocess
import threading
import time
import uuid
from pathlib import Path

AUDIO_SCRIPT = Path("packages/audio/audio_service.py").resolve()


class VoiceLive:
    def __init__(self, lang="en"):
        self.lang = lang
        self.proc = None
        self.responses = []
        self.lock = threading.Lock()
        self.reader = None
        self.started = False

    def start(self):
        print("Starting audio service...")
        self.proc = subprocess.Popen(
            ["python", "-u", str(AUDIO_SCRIPT)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

        # Wait for boot
        deadline = time.time() + 10
        while time.time() < deadline:
            time.sleep(0.1)
            with self.lock:
                for r in self.responses:
                    if r.get("type") == "status" and r.get("cmd") == "boot":
                        self.started = True
                        print("Audio service ready.")
                        return True
        print("FAIL: Audio service did not boot.")
        self.stop()
        return False

    def _read(self):
        for line in self.proc.stdout:
            line = line.strip()
            if line:
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    continue
                with self.lock:
                    self.responses.append(obj)

    def _send(self, cmd):
        cmd["id"] = str(uuid.uuid4())
        self.proc.stdin.write(json.dumps(cmd) + "\n")
        self.proc.stdin.flush()
        return cmd["id"]

    def _wait_for_ack(self, cmd_id, timeout=30):
        deadline = time.time() + timeout
        while time.time() < deadline:
            time.sleep(0.1)
            with self.lock:
                for r in self.responses:
                    if r.get("ack") == cmd_id:
                        return r
            if self.proc.poll() is not None:
                print("Process died.")
                return None
        return None

    def speak(self, text):
        cmd_id = self._send({"cmd": "speak", "text": text, "lang": self.lang})
        r = self._wait_for_ack(cmd_id, timeout=30)
        return r

    def listen(self, silence_ms=3000):
        cmd_id = self._send({"cmd": "listen", "lang": self.lang, "silence_ms": silence_ms})
        captions = []
        deadline = time.time() + silence_ms / 1000 + 30
        while time.time() < deadline:
            time.sleep(0.2)
            with self.lock:
                new = [r for r in self.responses if r.get("ack") == cmd_id]
                if new:
                    r = new[-1]
                    if r.get("type") == "status" and r.get("cmd") == "listen":
                        return " ".join(captions)
                    if r.get("type") == "caption":
                        captions.append(r.get("text", ""))
                        print(f"  > {r.get('text')}")
            if self.proc.poll() is not None:
                print("Process died.")
                break
        return " ".join(captions)

    def stop(self):
        if self.proc:
            try:
                self.proc.stdin.close()
            except Exception:
                pass
            try:
                self.proc.terminate()
                self.proc.wait(timeout=5)
            except Exception:
                self.proc.kill()


def main():
    v = VoiceLive()
    if not v.start():
        return

    print("\nVoice chat ready. Speak when the mic opens.")

    try:
        v.speak("Voice system online. I'm listening.")

        while True:
            print("\n--- Listening (speak now, 3s silence to stop) ---")
            text = v.listen(silence_ms=3000)
            if not text:
                print("  (nothing heard)")
                continue
            print(f"\nYou said: {text}")
            if any(w in text.lower() for w in ["bye", "goodbye", "exit", "stop"]):
                v.speak("Goodbye!")
                break
            reply = f"I heard you say: {text}"
            v.speak(reply)
    except KeyboardInterrupt:
        print("\nExiting.")
    finally:
        v.stop()


if __name__ == "__main__":
    main()

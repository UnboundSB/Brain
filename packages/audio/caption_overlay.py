#!/usr/bin/env python3
"""
Caption overlay — a small always-on-top bar that shows the live mic state and
captured speech. Runs as its own process so Tk crashes can never take down the
audio service.

Protocol (one JSON object per line on stdin):
  {"cmd": "show"}
  {"cmd": "status", "text": "MIC ACTIVE — speak now"}
  {"cmd": "caption", "text": "i love banana", "final": false}
  {"cmd": "hide"}

Reading stdin on EOF (parent closed the pipe / died) also closes the bar.
"""

import json
import queue
import sys
import threading
import time


def _stdin_reader(out: "queue.Queue[dict]"):
    try:
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                out.put(json.loads(line))
            except Exception:
                continue
    except Exception:
        pass
    # Parent closed stdin -> make sure the window goes away.
    out.put({"cmd": "hide"})


def main() -> None:
    try:
        import tkinter as tk  # type: ignore
    except Exception:
        return

    q: "queue.Queue[dict]" = queue.Queue()
    threading.Thread(target=_stdin_reader, args=(q,), daemon=True).start()

    root = tk.Tk()
    root.title("Nexus Mic")
    root.overrideredirect(True)
    try:
        root.attributes("-topmost", True)
    except Exception:
        pass
    root.configure(bg="#111418")

    screen_w = root.winfo_screenwidth()
    w = max(560, min(960, int(screen_w * 0.62)))
    h = 96
    x = (screen_w - w) // 2
    y = 28
    root.geometry(f"{w}x{h}+{x}+{y}")

    # Accent line at the top of the bar.
    accent = tk.Frame(root, bg="#ff3b30", height=3)
    accent.pack(fill="x")

    header = tk.Frame(root, bg="#111418")
    header.pack(fill="x", padx=14, pady=(6, 0))

    dot = tk.Label(header, text="●", bg="#111418", fg="#ff3b30",
                   font=("Segoe UI", 11, "bold"))
    dot.pack(side="left")

    status_label = tk.Label(
        header, text="Starting microphone…", bg="#111418", fg="#ff8a80",
        font=("Segoe UI", 10, "bold"), anchor="w",
    )
    status_label.pack(side="left", padx=(6, 0))

    caption_label = tk.Label(
        root, text="…", bg="#111418", fg="#ffffff",
        font=("Segoe UI", 17, "bold"), anchor="w", justify="left",
    )
    caption_label.pack(fill="both", expand=True, padx=14, pady=(2, 8))

    state = {"running": True, "pulse": True, "final_until": 0.0}
    started = time.time()

    def set_status(text: str):
        status_label.config(text=text)

    def set_caption(text: str, final: bool):
        caption_label.config(text=text, fg="#7CFFB2" if final else "#ffffff")
        state["final_until"] = time.time() + (1.5 if final else 0)

    def poll_queue():
        if not state["running"]:
            return
        try:
            while True:
                msg = q.get_nowait()
                cmd = msg.get("cmd")
                if cmd == "status":
                    set_status(str(msg.get("text", "")))
                elif cmd == "caption":
                    set_caption(str(msg.get("text", "")), bool(msg.get("final")))
                elif cmd == "show":
                    try:
                        root.deiconify()
                        root.lift()
                    except Exception:
                        pass
                elif cmd == "hide":
                    state["running"] = False
                    try:
                        root.destroy()
                    except Exception:
                        pass
                    return
        except queue.Empty:
            pass
        root.after(40, poll_queue)

    def pulse():
        if not state["running"]:
            return
        state["pulse"] = not state["pulse"]
        # If a final caption is showing, hold the accent green for a moment.
        if time.time() < state["final_until"]:
            accent.config(bg="#34c759")
            dot.config(fg="#34c759")
        else:
            accent.config(bg="#ff3b30")
            dot.config(fg="#ff3b30" if state["pulse"] else "#5a1f1c")
        if time.time() - started > 180:
            state["running"] = False
            try:
                root.destroy()
            except Exception:
                pass
            return
        root.after(350, pulse)

    root.after(40, poll_queue)
    root.after(350, pulse)
    try:
        root.mainloop()
    except Exception:
        pass


if __name__ == "__main__":
    main()

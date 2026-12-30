#!/usr/bin/env python3
"""
@brain/vision — local "eyes" sidecar for the Brain body.

Turns a screenshot into structured context ("screen -> context") in two tiers:

  Tier 0 — UIA: the foreground window's control tree via Windows UI Automation
           (win32gui + uiautomation) -> real buttons / fields / menus / lists with
           role, name, bounding box, center, and enabled state. Accurate, instant,
           no models.
  Tier 1 — OCR: RapidOCR over the captured screen -> text + boxes, for canvas /
           game / custom-drawn windows that UIA cannot read.

Both tiers degrade gracefully: if a dependency is missing that tier is skipped and
reported under "tiers"; the other still works. Nothing here is required to be heavy
— UIA alone is ~0 MB of models.

Long-lived process (like audio_service.py): the RapidOCR model loads once and stays
warm. Speaks the same stdio JSON-lines protocol the node already uses for audio:

  in :  {"cmd": "parse_screen" | "status", "id": "<ack>", ...}
  out:  {"type": "result", "ack": "<id>", "cmd": ..., "ok": true, ...}
        {"type": "error",  "ack": "<id>", "error": "..."}
"""

import json
import sys
import threading
import traceback
import warnings

# Emit UTF-8 so OCR'd text containing any Unicode (symbols, CJK, emoji) serializes
# cleanly — the node decodes the sidecar's stdout as UTF-8. Without this, Windows'
# default cp1252 piped stdout raises UnicodeEncodeError on non-ASCII text.
# Also silence the harmless mss DeprecationWarning so stderr stays clean.
warnings.filterwarnings("ignore", category=DeprecationWarning)
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

MAX_UIA = 300
MAX_DEPTH = 8
MAX_OCR = 200

# Roles worth surfacing even when unnamed (structural panes/windows are skipped).
INTERACTIVE = (
    "Button", "Edit", "CheckBox", "RadioButton", "ComboBox", "ListItem", "MenuItem",
    "TabItem", "Tab", "Hyperlink", "Slider", "ProgressBar", "Tree", "List",
    "Document", "Spinner", "ScrollBar", "StatusBar", "TitleBar", "Menu", "ToolBar",
)

_TIERS = {}


def _try_import(name):
    try:
        __import__(name)
        return True
    except Exception:
        return False


def tier_uia():
    if "uia" not in _TIERS:
        _TIERS["uia"] = _try_import("win32gui") and _try_import("uiautomation")
    return _TIERS["uia"]


def tier_ocr():
    if "ocr" not in _TIERS:
        _TIERS["ocr"] = _try_import("rapidocr_onnxruntime")
    return _TIERS["ocr"]


_OCR = None
_OCR_LOCK = threading.Lock()


def ensure_ocr():
    """Load RapidOCR once and keep it warm for the life of this process."""
    global _OCR
    if _OCR is not None:
        return _OCR
    with _OCR_LOCK:
        if _OCR is None:
            from rapidocr_onnxruntime import RapidOCR
            _OCR = RapidOCR()
    return _OCR


def grab_screen():
    """Primary monitor as a numpy BGR array + (width, height)."""
    import mss
    import numpy as np
    with mss.mss() as sct:
        shot = sct.grab(sct.monitors[1])
        arr = np.array(shot)          # BGRA
        return arr[:, :, :3], shot.width, shot.height   # BGR


def _rect(control):
    try:
        r = control.BoundingRectangle
        box = [int(r.left), int(r.top), int(r.right), int(r.bottom)]
    except Exception:
        return None
    # drop empty / zero-size rects
    if box[2] - box[0] <= 0 or box[3] - box[1] <= 0:
        return None
    return box


def _center(bbox):
    if not bbox:
        return None
    return [int((bbox[0] + bbox[2]) / 2), int((bbox[1] + bbox[3]) / 2)]


def _interesting(role, name):
    if name:
        return True
    r = role or ""
    return any(t in r for t in INTERACTIVE)


def walk_uia(hwnd, max_elements=MAX_UIA, max_depth=MAX_DEPTH):
    """Walk the foreground window's control tree -> element dicts (UIA tier)."""
    import uiautomation as auto
    try:
        root = auto.ControlFromHandle(hwnd)
    except Exception:
        return []
    if root is None:
        return []
    elements = []
    count = [0]

    def rec(c, depth):
        if count[0] >= max_elements or depth > max_depth:
            return
        try:
            children = c.GetChildren()
        except Exception:
            return
        for ch in children:
            if count[0] >= max_elements:
                return
            count[0] += 1
            try:
                role = ch.ControlTypeName
                name = (ch.Name or "").strip()
                bbox = _rect(ch)
                enabled = bool(getattr(ch, "IsEnabled", True))
            except Exception:
                continue
            if bbox and _interesting(role, name):
                elements.append({
                    "source": "uia",
                    "role": role,
                    "name": name[:120],
                    "bbox": bbox,
                    "center": _center(bbox),
                    "enabled": enabled,
                })
            rec(ch, depth + 1)

    rec(root, 0)
    return elements


def parse_screen(include_ocr=True, max_uia=MAX_UIA, max_ocr=MAX_OCR):
    import win32gui
    tiers = {"uia": tier_uia(), "ocr": bool(include_ocr and tier_ocr())}
    out = {"screen": None, "window": None, "tiers": tiers, "elements": [], "counts": {}}

    bgr = None
    try:
        bgr, w, h = grab_screen()
        out["screen"] = {"width": w, "height": h}
    except Exception as e:
        out["screen_error"] = repr(e)

    uia_elements = []
    if tiers["uia"]:
        try:
            hwnd = win32gui.GetForegroundWindow()
            if hwnd:
                try:
                    title = win32gui.GetWindowText(hwnd) or ""
                except Exception:
                    title = ""
                try:
                    cls = win32gui.GetClassName(hwnd) or ""
                except Exception:
                    cls = ""
                out["window"] = {"title": title[:120], "class": cls[:60], "hwnd": hwnd}
                uia_elements = walk_uia(hwnd, max_elements=max_uia)
        except Exception as e:
            out["uia_error"] = repr(e)

    ocr_elements = []
    if tiers["ocr"] and bgr is not None:
        try:
            ocr = ensure_ocr()
            res, _elapse = ocr(bgr)
            for item in (res or [])[:max_ocr]:
                box, text, conf = item[0], item[1], item[2]
                xs = [p[0] for p in box]
                ys = [p[1] for p in box]
                bbox = [int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))]
                ocr_elements.append({
                    "source": "ocr",
                    "text": (text or "").strip()[:160],
                    "bbox": bbox,
                    "center": _center(bbox),
                    "conf": round(float(conf), 3) if conf is not None else None,
                })
        except Exception as e:
            out["ocr_error"] = repr(e)

    out["elements"] = uia_elements + ocr_elements
    out["counts"] = {"uia": len(uia_elements), "ocr": len(ocr_elements)}
    return out


def cmd_status():
    return {
        "ok": True,
        "tiers": {"uia": tier_uia(), "ocr": tier_ocr()},
        "deps": {
            "win32gui": _try_import("win32gui"),
            "uiautomation": _try_import("uiautomation"),
            "rapidocr_onnxruntime": _try_import("rapidocr_onnxruntime"),
            "mss": _try_import("mss"),
            "numpy": _try_import("numpy"),
        },
    }


def _emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            cmd = json.loads(line)
        except Exception:
            continue
        ack = cmd.get("id")
        name = cmd.get("cmd")
        try:
            if name == "status":
                res = cmd_status()
            elif name == "parse_screen":
                res = parse_screen(
                    include_ocr=cmd.get("ocr", True),
                    max_uia=int(cmd.get("maxUia", MAX_UIA)),
                    max_ocr=int(cmd.get("maxOcr", MAX_OCR)),
                )
            else:
                _emit({"type": "error", "ack": ack, "error": "unknown cmd '%s'" % name})
                continue
            res["type"] = "result"
            res["ack"] = ack
            res["cmd"] = name
            res.setdefault("ok", True)
            _emit(res)
        except Exception:
            _emit({
                "type": "error",
                "ack": ack,
                "error": "vision service error",
                "trace": traceback.format_exc()[-800:],
            })


if __name__ == "__main__":
    main()

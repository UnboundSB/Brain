# `@brain/vision` — the Brain's eyes

Local, lightweight "screen → context" sidecar. It turns a screenshot into **structured elements** an agent can reason about and act on — instead of shipping raw pixels (and tokens) to a multimodal model.

Two tiers, both optional, both degrade gracefully:

| Tier | What it reads | Deps | Size | Notes |
|------|---------------|------|------|-------|
| **UIA** | The foreground window's control tree — buttons, fields, menus, lists with **role, name, bounding box, center, enabled** | `uiautomation`, `mss`, `pywin32`, `numpy` | ~few MB | Accurate, instant, **no models**. Best for native apps + browsers. |
| **OCR** | Text + boxes anywhere on screen (canvas, terminals, games, custom-drawn UI) | `rapidocr_onnxruntime` | ~150–250 MB | Runs on CPU via ONNX. **No torch, no GPU.** |

> We deliberately do **not** bundle OmniParser / Florence-2 / Qwen-VL — those are multi-GB and won't fit a typical laptop. UIA + RapidOCR covers the vast majority of "what's on my screen and what can I click" without the weight. Add a heavy semantic backend later if you ever need it.

## Setup

```bash
# Default (UIA + OCR):
python scripts/setup_vision.py

# Lightest — UIA only, no OCR models (~few MB):
python scripts/setup_vision.py --tier lite

# Install + verify, skipping the sidecar smoke test:
python scripts/setup_vision.py --no-test
```

The script installs deps, checks imports, and runs a `status` handshake against the sidecar. Exit 0 = ready.

Requirements: **Python 3.9+** on the node machine (Windows for the UIA tier — it uses `win32gui` + Windows UI Automation). The OCR tier is cross-platform.

## How it's used

The node spawns `vision_service.py` as a **long-lived sidecar** (like the audio service) so the OCR model stays warm, and speaks to it over stdio JSON-lines. The tool is:

- **`computer.parse_screen`** — read-only sensing (like `computer.screenshot`), so it needs **no permit**.
  - args: `{ ocr?: boolean (default true), maxUia?: number, maxOcr?: number }`
  - returns: `{ screen:{width,height}, window:{title,class,hwnd}, tiers:{uia,ocr}, elements:[...], counts:{uia,ocr} }`
  - each element: `{ source:"uia"|"ocr", role|text, name?, bbox:[x1,y1,x2,y2], center:[cx,cy], enabled?|conf? }`

Set `ocr:false` for the fastest UIA-only pass. `maxUia`/`maxOcr` cap element counts so the result stays token-friendly (defaults 300 / 200).

### Try it without a relay (node dev mode)
```bash
node packages/node/src/cli.js --exec computer.parse_screen --args '{"ocr":false,"maxUia":20}'
```

### Try the sidecar directly
```bash
echo '{"cmd":"status","id":"1"}' | python packages/vision/vision_service.py
echo '{"cmd":"parse_screen","id":"2","ocr":false}' | python packages/vision/vision_service.py
```

## Protocol (stdio JSON-lines)

Same shape as `packages/audio/audio_service.py`:

- **in:** `{"cmd":"parse_screen"|"status","id":"<ack>", ...}`
- **out:** `{"type":"result","ack":"<id>","cmd":...,"ok":true, ...}` or `{"type":"error","ack":"<id>","error":"..."}`

The sidecar emits UTF-8 (so OCR'd Unicode — symbols, CJK, emoji — serializes cleanly).

## Troubleshooting

- **`vision service not found`** — run `python scripts/setup_vision.py`.
- **UIA tier empty for a terminal/game** — expected; those windows don't expose a UIA tree. Use the OCR tier (`ocr:true`).
- **`python executable not found`** — the node looks for `python` / `python3` / `py` on PATH.
- **Slow first OCR call** — RapidOCR loads its models once (~1–3s); the sidecar keeps them warm afterward.
- **UnicodeEncodeError** — already handled (sidecar forces UTF-8 stdout); if you see it, you're running an old copy.

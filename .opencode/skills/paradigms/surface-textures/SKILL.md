---
name: surface-textures
description: "Surface textures — grain, noise, halftone dots, paper and linen rendered with inline SVG feTurbulence data-URIs and CSS gradients. Use when a design calls for tactile print-like depth, risograph grain, paper tooth or linen weave: editorial pages, print-inspired layouts, hero backgrounds, card stock."
triggers: [surface texture, grain texture, noise texture, halftone, paper texture, linen texture, feTurbulence, riso grain, grain overlay]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css, texture]
---

# surface-textures

> One-line truth: texture is seasoning, not the meal — one texture per surface, at .04–.12 opacity, and if you can consciously see it, it's too strong.

## When to use it
- Editorial / print-inspired pages that need tooth (paper, risograph grain)
- Flat color blocks that feel sterile (hero washes, solid cards)
- Card-stock, linen or craft-paper materials for `skeuo-modern` surfaces
- Adding a single tactile layer under glass or photography to kill banding

## When NOT to (and what to use instead)
- Text-dense reading passages at length → plain paper flat color; texture behind every paragraph is noise
- The backdrop already has imagery/gradients → skip texture (it fights the image)
- You need blur/translucency → that's `glass-morphism`, not texture
- An APP UI (dense product surfaces) → `material-you-tonal`; texture there reads as dirt

## The exact recipe (ordered)
1. **Name the ONE texture** for the surface (grain? dots? paper fiber?). Never stack grain + dots + weave — they moiré.
2. **Define tokens** (copy the block below verbatim — all three data-URIs included, pick one).
3. **Apply as a `::after` fixed/absolute overlay** above the background, below the content — or as a `background-image` layer under the content for static surfaces.
4. **Opacity .04–.12.** Light surfaces: dark texture at low alpha; dark surfaces: white texture at low alpha. Never above .12.
5. **`pointer-events: none`** on every texture overlay — always.
6. **`background-blend-mode: multiply`** (light) / `screen` (dark) when the texture sits ON a gradient or image and must interact with it.
7. **Test at 1× DPI and on mobile.** feTurbulence tiles fine; halftone dots can moiré — keep the dot tile ≥ 12px.

## Tokens (copy-paste) — three reusable data-URIs
```css
:root {
  /* 1) FINE GRAIN / NOISE — universal tooth */
  --tex-noise: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E");
  /* 2) HALFTONE DOTS — riso/print poster feel */
  --tex-dots: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18'%3E%3Ccircle cx='4' cy='4' r='1.6' fill='%23000'/%3E%3Ccircle cx='13' cy='13' r='1.6' fill='%23000'/%3E%3C/svg%3E");
  /* 3) PAPER FIBER — laid-paper tooth (fine crosshatch) */
  --tex-paper: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='turbulence' baseFrequency='0.28 0.32' numOctaves='2' seed='7' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23p)' opacity='0.35'/%3E%3C/svg%3E");
  --tex-opacity: .07;          /* global dial — keep .04–.12 */
  --tex-blend:  multiply;      /* screen on dark surfaces */
}
```

## Minimal working pattern (copy-paste)
Grain overlay over a warm paper hero — the canonical single-texture setup.
```html
<section class="grain-hero">
  <div class="grain-content">
    <h1>Printed, not posted.</h1>
    <p>A risograph-soul page with one layer of honest tooth.</p>
  </div>
</section>
<style>
.grain-hero { position: relative; min-height: 100svh; display: grid; place-items: center;
  background: linear-gradient(160deg, #f3ead8 0%, #e9dcc3 100%);
  font-family: Georgia, 'Times New Roman', serif; color: #2b2118; overflow: hidden; }
.grain-hero::after {           /* THE texture — one layer, low alpha */
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: var(--tex-noise); background-size: 300px 300px;
  opacity: var(--tex-opacity); mix-blend-mode: multiply; }
.grain-content { position: relative; text-align: center; padding: 32px; }
.grain-content h1 { font-size: clamp(2.4rem, 7vw, 4.5rem); margin: 0 0 12px; letter-spacing: -0.02em; }
.grain-content p { margin: 0; font-size: 1.15rem; color: #4a3d2e; }  /* 8.9:1 */
</style>
```

## Overlay vs. blend — which to use
| setup | method | when |
|---|---|---|
| flat color bg + texture | `::after` overlay, `opacity` .04–.12, `pointer-events:none` | most cases |
| gradient/image bg + texture | `background-image: <gradient>, var(--tex-noise)` + `background-blend-mode: multiply/overlay` | texture must react to what's below |
| fixed full-page grain | one `body::after` with `position: fixed; inset: -50%` oversized to avoid edge gaps | film-grain feel; verify perf on low-end mobile |
| card stock on white | `var(--tex-paper)` inside the card's `background-image` | `skeuo-modern` paper material |
| halftone print block | `var(--tex-dots)` on a colored panel, dots `#000` at .08 | riso/poster sections only |

## Compressed reference
| knob | safe range | note |
|---|---|---|
| opacity | .04–.12 | >.12 reads as dirt; <.04 invisible = wasted bytes |
| noise baseFrequency | .6–1.0 (fine); .15–.35 (cloudy) | octaves 2–4; stitchTiles always `stitch` |
| dots tile | 12–24px, r 1–2px | smaller = moiré on mobile |
| blend mode | multiply (light bg) / screen (dark bg) / overlay (gradient) | normal blend = gray film, avoid |
| textures per surface | ONE | grain + dots + weave = moiré stew |
| ::after size | `inset: 0` (tiled) or oversize fixed -50% | fixed needs oversize to avoid edge reveal on scroll |

## Common mistakes (✕ hard rules)
- ✕ Opacity above .12 (or "I can see the grain") — texture must be felt, not seen
- ✕ Stacking 2+ textures on one surface (moiré, mud, misery)
- ✕ Texture under body copy at reading sizes (.04 max there, or skip entirely)
- ✕ Forgetting `pointer-events: none` (invisible click-eater over the whole viewport)
- ✕ Using `normal` blend on colored backgrounds (gray film, not tooth)
- ✕ Loading textures as external images/CDNs — feTurbulence data-URIs are self-contained and free
- ✕ No fallback for `prefers-contrast: more` (ship a flat variant with the texture overlay disabled)

## Definition of done
- [ ] Exactly one texture per surface; named in a comment or token
- [ ] Opacity within .04–.12; verified with devtools (not eyeballed)
- [ ] `::after`/overlay has `pointer-events: none`
- [ ] Blend mode matches surface (multiply on light / screen on dark)
- [ ] Text on textured surface ≥ 4.5:1 (texture never sits under body text at high contrast need)
- [ ] `prefers-contrast: more` disables the texture overlay
- [ ] Tested at 1× DPI + one phone; no moiré on halftone tiles
- [ ] Zero external assets — all textures inline data-URIs

## Related paradigms
- `skeuo-modern` — paper/leather materials consume `--tex-paper` and grain
- `glass-morphism` — grain under glass adds depth without more blur
- `clay-morphism` — a whisper of grain (≤ .06) warms candy surfaces
- `riso-print` — halftone dots are its native texture
- `aurora-mesh` — grain kills gradient banding on mesh backgrounds
- `editorial-mag` — paper texture is the house style for magazine layouts

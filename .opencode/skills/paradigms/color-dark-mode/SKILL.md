---
name: color-dark-mode
description: "OKLCH-based color systems with light/dark themes — semantic tokens over raw hex, [data-theme] attribute plus prefers-color-scheme fallback, elevation-by-lightness for dark surfaces, and a 9-stop neutral ramp. Use when a design needs dark mode, OKLCH palettes, theme tokens, surface elevation, neutral ramps: color-scheme, data-theme, oklch."
triggers: [dark mode, oklch, color tokens, theme switch, data-theme, prefers-color-scheme, neutral ramp, semantic color tokens, elevation dark mode, light dark theme]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# color-dark-mode

> One-line truth: dark UI is designed, not inverted — surfaces get lighter as they rise, primaries get desaturated, and text never uses pure white.

## When to use it
- Any product shipping both light and dark themes
- Design systems replacing hex-everywhere with semantic, themeable tokens
- Palettes built in OKLCH so lightness/chroma/hue stay predictable

## When NOT to (and what to use instead)
- Single-theme marketing page that will never have dark mode → pick light OR dark deliberately, skip the token machinery
- Image-driven art direction (duotone photos, film) → `riso-print` or `surface-textures`; tokens won't save a bad photo grade
- Print stylesheet → `light-dark()` doesn't print; define a print block separately

## The exact recipe (ordered)
1. **Name semantics, not values**: `--surface`, `--surface-2`, `--text`, `--text-muted`, `--accent`, `--accent-contrast`. Raw `--blue-500` in components = leak.
2. **Build the neutral ramp in OKLCH** (L C H). Keep C ≈ 0.004–0.01 (faint warmth or coolness), vary only L. 9 stops, 50→950.
3. **Dark theme = lighten surfaces, not shadows.** Elevation steps: bg → +0.05 L per level. Shadows barely read on dark.
4. **Desaturate primaries on dark**: same hue, chroma ×0.7–0.85, lightness +0.05–0.1 vs. light theme.
5. **Wire the theme**: `[data-theme="dark"]` on `<html>` wins; `@media (prefers-color-scheme: dark)` as fallback when attribute absent.
6. **`color-scheme: light dark`** on `:root` (scoped per theme) so form controls/scrollbars match.
7. **Contrast check BOTH themes** — a ramp that passes AA in light can fail in dark at the muted end.

## Tokens (copy-paste)
```css
:root {
  color-scheme: light;
  /* 9-stop neutral ramp (faint cool, C 0.006) */
  --neutral-50:  oklch(98.5% 0.006 250);
  --neutral-100: oklch(96%   0.006 250);
  --neutral-200: oklch(90%   0.008 250);
  --neutral-300: oklch(82%   0.008 250);
  --neutral-400: oklch(70%   0.008 250);
  --neutral-500: oklch(55%   0.008 250);
  --neutral-600: oklch(42%   0.008 250);
  --neutral-700: oklch(32%   0.008 250);
  --neutral-800: oklch(24%   0.008 250);
  --neutral-900: oklch(18%   0.008 250);
  --neutral-950: oklch(12%   0.006 250);
  /* semantic — light */
  --bg: var(--neutral-50);
  --surface: var(--neutral-100);
  --surface-2: var(--neutral-200);
  --border: var(--neutral-300);
  --text: var(--neutral-900);
  --text-muted: var(--neutral-600);
  --accent: oklch(52% 0.18 262);
  --accent-hover: oklch(46% 0.19 262);
  --accent-contrast: oklch(99% 0.005 250);
}
[data-theme="dark"] {
  color-scheme: dark;
  --bg: var(--neutral-950);
  --surface: var(--neutral-900);   /* +L per elevation step */
  --surface-2: var(--neutral-800);
  --border: var(--neutral-700);
  --text: oklch(93% 0.01 250);     /* never #fff */
  --text-muted: oklch(72% 0.01 250);
  --accent: oklch(72% 0.13 262);   /* desaturated, lighter */
  --accent-hover: oklch(78% 0.13 262);
  --accent-contrast: oklch(18% 0.02 262);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* same as [data-theme="dark"] block above */ }
}
```

## Minimal working pattern (copy-paste)
```html
<html lang="en" data-theme="dark">
<head>
<script>
  // Pre-paint: honor stored choice, else OS. Prevents theme flash.
  const t = localStorage.getItem('theme');
  if (t) document.documentElement.dataset.theme = t;
</script>
<style>
body { background: var(--bg); color: var(--text); font-family: system-ui, sans-serif; }
.card { background: var(--surface); border: 1px solid var(--border);
  border-radius: 12px; padding: 1.25rem; }
.card h2 { margin-top: 0; }
.muted { color: var(--text-muted); }
.btn { background: var(--accent); color: var(--accent-contrast); border: 0;
  border-radius: 8px; padding: .6rem 1.1rem; font-weight: 600; cursor: pointer; }
.btn:hover { background: var(--accent-hover); }
.btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
</head>
<body>
  <article class="card">
    <h2>Elevation, not shadow</h2>
    <p class="muted">This card is --surface; the page behind it is --bg.</p>
    <button class="btn">Primary action</button>
  </article>
</body>
</html>
```

## OKLCH cheatsheet
`oklch(L C H)` — L 0–1 or 0–100% (lightness), C 0–0.4 (chroma, ~0.1–0.2 lively), H 0–360 (hue). `oklch(from var(--accent) calc(l - 0.1) c h)` is valid relative color syntax in modern browsers for on-the-fly derivation. Keep C < 0.02 for neutrals. Gamut mapping: `oklch()` clamps out-of-sRGB chroma automatically in browsers, but check P3 displays if you author vivid accents.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| neutral chroma | 0.004–0.012 | slight warmth 60–80 H or cool 240–260 H |
| dark bg lightness | 0.12–0.16 | pure black causes halation on OLED |
| dark surface step | +0.05–0.07 L per elevation level | max 3 levels |
| dark text lightness | 0.88–0.93 | never 1.0 (pupils strain) |
| accent chroma on dark | ×0.7–0.85 of light value | else it vibrates |
| muted text (dark) | ≥ 0.70 L | keeps ≥ 4.5:1 on --surface |
| border alpha | solid token, not rgba grey | theme-flips automatically |
| APCA | Lc 75+ body, Lc 60 min | stricter than 4.5:1 in dark |

**APCA note**: in dark mode WCAG 2.1 ratios mislead. Body text on dark should target APCA Lc ≥ 75 (roughly 4.5:1 still passes, but a "passing" 4.5:1 grey on near-black can read far worse). Check with apcacontrast.com, not just the DevTools picker.

## Common mistakes (✕ hard rules)
- ✕ `filter: invert(1)` or `mix-blend-mode: difference` as "dark mode" (images invert, semantics invert, charts lie)
- ✕ Pure `#000` background / pure `#fff` text (OLED halation, smearing)
- ✕ Shadows for elevation in dark theme — lighten the surface instead
- ✕ Same accent chroma in both themes (dark-mode primaries glow radioactively)
- ✕ Semantic tokens referencing theme-specific values inline in components (defeats the theme flip)
- ✕ Theme toggle that flips after first paint (flash of wrong theme) — set `data-theme` pre-paint in `<head>`
- ✕ Forgetting `color-scheme` — native scrollbars/inputs stay light on dark pages
- ✕ Testing light theme only (muted ramp midpoint fails AA in one of the two)

## Definition of done
- [ ] Zero raw hex in components; only semantic tokens
- [ ] 9-stop neutral ramp in OKLCH, both themes, values match the token block
- [ ] `[data-theme]` + `prefers-color-scheme` fallback both wired; no FOUC
- [ ] `color-scheme` set per theme; form controls verified
- [ ] Elevation visible via surface lightness (≥ 3 steps), shadows subtle
- [ ] Text/contrast ≥ 4.5:1 in BOTH themes; APCA spot-check on muted text
- [ ] `accent-contrast` passes AA on the accent in both themes

## Related paradigms
- `contrast-accessibility` — verify the ramp, don't trust your eyes
- `gradient-ink` — gradient text on dark needs the same desaturation rule
- `glass-morphism` — glass fills derive from `--surface` in dark themes
- `material-you-tonal` — Material's tonal palette is the same OKLCH-L-ramp idea, formalized

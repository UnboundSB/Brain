---
name: icon-systems
description: "One icon set, one weight, one optical size — Lucide-style line icons on a 24px grid with stroke 1.5–2px, currentColor inheritance, and inline SVG sprites. Use when adding or auditing icons: icon buttons, nav, toolbars, empty states, feature lists."
triggers: [icon system, icon set, lucide, line icons, svg sprite, icon button, stroke width, 24px grid, currentColor icons]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# icon-systems

> One-line truth: an icon system is a typography decision — pick one set, one weight, one grid, and never mix.

## When to use it
- Any UI with more than a handful of glyphs: toolbars, nav, forms, empty states, settings rows
- Design systems where consistency across pages/teams matters more than any single icon
- Products shipping without an icon font or JS icon runtime — inline SVG sprites are the zero-dependency baseline

## When NOT to (and what to use instead)
- Brand/logo marks → dedicated logo files, never the icon set
- Illustrations or spot art → `surface-textures` / bespoke illustration, not stretched icons
- Dense data viz glyphs → chart library marks, not UI icons
- Need playful filled shapes → pick ONE filled set deliberately; do not mix filled + outline ad hoc

## The exact recipe (ordered)
1. **Pick one set.** Lucide-style (MIT, 24px grid, stroke-based) is the safe default. If the brand already ships Material Symbols or Phosphor, use that — one set, full stop.
2. **Fix the stroke.** `stroke-width: 2` for default UI, `1.5` for large display sizes (32px+). Never vary per icon within a row or toolbar.
3. **Fix the grid.** 24×24 viewBox, ~2px safe padding, key shape 20×20. Sizes: 20 (dense/inline), 24 (default), 32 (empty states/feature bullets).
4. **Ship as an inline `<symbol>` sprite** at the top of `<body>`, referenced with `<use href="#icon-x">`. No external requests, no icon font.
5. **Inherit color.** `stroke: currentColor; fill: none` — icons take text color for free, including hover/disabled/dark.
6. **Accessibility.** Decorative icons: `aria-hidden="true" focusable="false"`. Icon-only buttons: the BUTTON gets `aria-label`, the svg stays hidden.
7. **Optical alignment.** Icons sit on the text baseline grid: `display: inline-flex; vertical-align: -0.125em` (or align via flex with `align-items: center`).

## Tokens (copy-paste)
```css
:root {
  --icon-size-sm: 20px;
  --icon-size: 24px;
  --icon-size-lg: 32px;
  --icon-stroke: 2;             /* 1.5 for 32px display contexts */
  --icon-stroke-lg: 1.5;
  --icon-color: currentColor;
  --icon-muted: color-mix(in srgb, currentColor 55%, transparent);
  --icon-gap: 0.5em;
}
.icon { width: var(--icon-size); height: var(--icon-size);
  stroke: var(--icon-color); stroke-width: var(--icon-stroke);
  fill: none; stroke-linecap: round; stroke-linejoin: round;
  flex: 0 0 auto; }
.icon--sm { width: var(--icon-size-sm); height: var(--icon-size-sm); }
.icon--lg { width: var(--icon-size-lg); height: var(--icon-size-lg); stroke-width: var(--icon-stroke-lg); }
.icon-btn { display: inline-flex; align-items: center; justify-content: center;
  width: 40px; height: 40px; border-radius: 10px; border: 0; background: transparent;
  color: inherit; cursor: pointer; }
.icon-btn:hover { background: rgba(127,127,127,.12); }
.icon-btn:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
```

## Minimal working pattern (copy-paste)
```html
<!-- Sprite: once per page, hidden -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="icon-search" viewBox="0 0 24 24">
    <circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>
  </symbol>
  <symbol id="icon-settings" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>
  </symbol>
  <symbol id="icon-trash" viewBox="0 0 24 24">
    <path d="M4 7h16M9 7V4h6v3M6 7l1.5 13h9L18 7"/>
  </symbol>
</svg>

<!-- Decorative icon next to text: hidden from AT -->
<button class="btn">
  <svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#icon-search"/></svg>
  Search
</button>

<!-- Icon-only button: label on the button, svg hidden -->
<button class="icon-btn" aria-label="Delete item">
  <svg class="icon" aria-hidden="true" focusable="false"><use href="#icon-trash"/></svg>
</button>
<style>
.btn { display: inline-flex; align-items: center; gap: var(--icon-gap);
  padding: 10px 16px; border-radius: 10px; border: 1px solid rgba(127,127,127,.35);
  background: transparent; color: inherit; font: inherit; cursor: pointer; }
</style>
```
Notes: `<use href>` (SVG2) — add `xlink:href` only if you must support legacy Safari. Sprite `<symbol>`s carry no width/height; sizing lives on `.icon`.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| grid | 24×24 viewBox | 16 only for favicon-scale; never re-draw |
| stroke-width | 2 (UI) / 1.5 (≥32px) | one value per context, per view |
| sizes | 20 / 24 / 32 | two adjacent steps max per toolbar |
| color | `currentColor` | muted = 55% alpha of currentColor |
| corner radius | round caps + joins | matches Lucide; sharp joins read aggressive |
| hit target | ≥ 40×40px button | icon may be 24, target may not |
| contrast | ≥ 3:1 vs background | icons are UI components (WCAG 1.4.11) |

## Common mistakes (✕ hard rules)
- ✕ Mixing filled and outline icons in the same view or toolbar
- ✕ Per-icon stroke-width drift (1.5 here, 2 there) — set it once on `.icon`
- ✕ Icon-only button with no `aria-label` (screen reader announces "button", nothing else)
- ✕ `aria-hidden="true"` on the BUTTON instead of the svg, or a focusable svg inside a hidden sprite
- ✕ Hard-coded `stroke="#333"` — kills dark mode; always `currentColor`
- ✕ Scaling one icon inline via `width: 37px` to "make it fit" — pick the next grid size
- ✕ External sprite fetched over network + FOUC of missing icons; inline it or it doesn't ship

## Definition of done
- [ ] One set in use; grep shows zero off-set icons (no random Heroicons/Material mix)
- [ ] Single stroke-width per size context; caps/joins round everywhere
- [ ] Sprite inline in the HTML/layout, no network icon request
- [ ] All decorative svgs `aria-hidden="true" focusable="false"`
- [ ] Every icon-only button has a visible focus ring and an `aria-label`
- [ ] Icons inherit `currentColor`; hover/disabled/dark all verified
- [ ] Icon contrast ≥ 3:1 against its actual background

## Related paradigms
- `hairline-rules` — 1px strokes pair naturally with 1.5–2px icon strokes
- `elevation-depth` — icon buttons need a hover surface, not a shadow, to read as pressable
- `motion-tokens` — icon micro-transitions (rotate on open, check on save) use `--dur-fast`
- `glass-morphism` — icons on glass inherit white; verify 3:1 against worst-case backdrop

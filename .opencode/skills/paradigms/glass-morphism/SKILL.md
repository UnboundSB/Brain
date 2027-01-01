---
name: glass-morphism
description: "Frosted-glass surfaces (glassmorphism) and its Apple-style evolution Liquid Glass — translucent panels over vivid backdrops. Use when a design calls for glassmorphic/frosted/liquid-glass UI: cards, nav bars, overlays, modals over rich backgrounds."
triggers: [glassmorphism, glass morphism, frosted glass, liquid glass, glass ui, glass card, translucent panel, backdrop blur]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css, ui]
---

# glass-morphism

> One-line truth: glass only works when there is something vivid **behind** it — a glass panel over a flat beige page is just a gray rectangle.

## When to use it
- Dashboards/media overlays/floating nav over rich, colorful, or imagery-heavy backdrops
- Layer separation: background = context, panel = active content, overlay = immediate action
- Marketing heroes where the product screenshot sits behind a control bar

## When NOT to (and what to use instead)
- Flat, monochrome, or text-dense pages → `material-you-tonal` (Material 3 Expressive)
- Needs a tactile "pressed into the surface" feel → `neo-morphism`
- Reading surfaces with long body copy → solid surfaces (`surface-textures` + plain paper); blur kills legibility
- User prefers reduced transparency (OS setting) → you MUST fall back to a solid panel (see a11y below)

## The exact recipe (ordered)
1. **Make the backdrop vivid first.** Gradient mesh, image, aurora blobs. Verify the backdrop alone looks good — glass is a lens, not a fix.
2. **Define tokens** (copy the block below verbatim, retune hues to your backdrop).
3. **Apply glass ONLY to the floating layer** — one nav, the cards, the modal. Never to body text containers.
4. **Add the highlight trio** that makes glass read as glass: translucent white fill, 1px top/left light stroke, inner highlight (`inset 0 1px 0 rgba(255,255,255,.35)`).
5. **Blur**: `backdrop-filter: blur(16px) saturate(1.15)`. Always ship `-webkit-backdrop-filter` too.
6. **Shadow for lift**, soft and wide — never a hard offset shadow.
7. **Test contrast of the text ON the glass**, not the page background. Body text on glass needs ≥ 4.5:1 against the *worst-case* backdrop region behind it.

## Tokens (copy-paste)
```css
:root {
  --glass-fill: rgba(255, 255, 255, 0.14);      /* surface tint — tune to backdrop */
  --glass-fill-strong: rgba(255, 255, 255, 0.22);
  --glass-stroke: rgba(255, 255, 255, 0.35);    /* 1px light edge, top/left */
  --glass-stroke-dim: rgba(255, 255, 255, 0.18);
  --glass-highlight: rgba(255, 255, 255, 0.5);  /* inset top highlight */
  --glass-blur: 16px;
  --glass-sat: 1.15;
  --glass-shadow: 0 18px 50px rgba(10, 12, 24, 0.35);
  --glass-radius: 18px;
}
/* Dark-vivid backdrops: flip fill to black-tints */
.dark-backdrop {
  --glass-fill: rgba(16, 20, 34, 0.42);
  --glass-stroke: rgba(255, 255, 255, 0.22);
  --glass-highlight: rgba(255, 255, 255, 0.28);
}
```

## Minimal working pattern (copy-paste)
```html
<section class="hero"><!-- vivid backdrop: image/gradient/mesh -->
  <nav class="glass-nav">
    <span class="wordmark">Axiom</span>
    <a class="glass-cta" href="#signup">Get access</a>
  </nav>
  <div class="glass-panel">
    <h1>Signal from noise.</h1>
    <p>Panel copy sits on glass; the vivid mesh stays visible at the edges.</p>
  </div>
</section>
<style>
.hero { min-height: 100svh; display: grid; place-items: center;
  background: radial-gradient(1200px 800px at 20% 10%, #7c3aed 0%, transparent 55%),
              radial-gradient(1000px 700px at 85% 25%, #0ea5e9 0%, transparent 55%),
              radial-gradient(900px 900px at 50% 90%, #f43f5e 0%, transparent 60%),
              #0b0620; }
.glass-nav { position: fixed; top: 18px; left: 50%; transform: translateX(-50%);
  display: flex; gap: 24px; align-items: center; padding: 12px 22px; border-radius: 999px;
  background: var(--glass-fill); border: 1px solid var(--glass-stroke);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat));
          backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat));
  box-shadow: inset 0 1px 0 var(--glass-highlight), var(--glass-shadow); }
.glass-panel { max-width: 560px; padding: 36px; border-radius: var(--glass-radius);
  background: var(--glass-fill); border: 1px solid var(--glass-stroke);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat));
          backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-sat));
  box-shadow: inset 0 1px 0 var(--glass-highlight), var(--glass-shadow); color: #fff; }
.glass-panel p { color: rgba(255,255,255,.82); }
.glass-cta { background: #fff; color: #0b0620; padding: 10px 18px; border-radius: 999px; font-weight: 600; text-decoration: none; }
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass-nav, .glass-panel { background: #1c1830; backdrop-filter: none; -webkit-backdrop-filter: none; }
}
</style>
```

## Liquid Glass (Apple's evolution — use sparingly)
Classic glass = static blur + tint. Liquid Glass = specular highlights + refraction feel that respond to light/content/interaction. Web approximation, no canvas needed:
```css
.liquid-panel { position: relative; overflow: hidden; isolation: isolate;
  background: linear-gradient(160deg, rgba(255,255,255,.28), rgba(255,255,255,.08) 40%, rgba(255,255,255,.02));
  border: 1px solid rgba(255,255,255,.45);
  backdrop-filter: blur(22px) saturate(1.3);
}
.liquid-panel::before { /* refractive edge light */
  content: ""; position: absolute; inset: -40% -60% auto -60%; height: 70%;
  background: linear-gradient(100deg, transparent 20%, rgba(255,255,255,.5) 45%, rgba(255,255,255,.05) 60%, transparent 80%);
  transform: translateX(-30%) rotate(8deg); pointer-events: none; }
.liquid-panel::after { /* moving specular sweep on hover */
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0;
  background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.35) 48%, transparent 65%);
  transition: opacity .4s ease; }
.liquid-panel:hover::after { opacity: 1; }
```
Liquid Glass is for floating navigation/controls over imagery — never for dense UI chrome everywhere. If in doubt, ship classic glass.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| blur | 10–28px | <10 = unreadable tint; >28 = smear |
| fill alpha | .10–.25 (light) / .35–.5 (dark) | keep text contrast, not fill alpha |
| stroke alpha | .25–.45 top/left | bottom/right usually rgba .12 |
| radius | 14–24px; 999px for pills | larger on dark backdrops |
| saturate() | 1.05–1.4 | >1.4 looks "candy" |
| shadow | soft, wide: 0 16–28px, blur 40–60px, alpha ≤ .4 | hard shadows break the material |

## Common mistakes (✕ hard rules)
- ✕ Glass over a flat/single-color background (invisible effect = gray box)
- ✕ Body copy or form inputs directly on the glass without a local scrim/panel behind them
- ✕ `backdrop-filter` without `-webkit-` prefix (Safari) — always ship both
- ✕ No fallback for `prefers-reduced-transparency` / `prefers-contrast: more` (shipping unreadable UI)
- ✕ Glass everywhere — nav + cards + modal + sidebar all blurred (visual mush, GPU cost)
- ✕ Animating `backdrop-filter` itself (blur transitions are janky — animate opacity/transform instead)
- ✕ White 1px borders on all four sides equally (glass needs directional light: bright top/left, dim bottom/right)

## Definition of done
- [ ] Backdrop is vivid and intentional (image/mesh/gradient), not `#fff`
- [ ] Only the floating layer is glass; long-form text is on solid scrims
- [ ] `-webkit-backdrop-filter` + standard `backdrop-filter` both present
- [ ] Contrast of text ON glass ≥ 4.5:1 (worst-case region); checked with a contrast tool
- [ ] `prefers-reduced-transparency` and `prefers-contrast` fallbacks present and tested
- [ ] Safari + one Chromium tested; no console errors
- [ ] Hero LCP ok — backdrop image preloaded, not lazy-loaded

## Related paradigms
- `aurora-mesh` — the backdrop this material sits on
- `material-you-tonal` — pick this instead when the page is light/flat
- `neo-morphism` / `clay-morphism` — competing "soft" materials; don't mix in one view
- `surface-textures` — grain under glass adds depth without more blur
- `scroll-motion` — parallax the backdrop, keep the glass still

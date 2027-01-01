---
name: tunnel-scroll
description: "Tunnel navigation / 3D depth-scroll — nested 3D tunnel via CSS perspective + scale/translateZ layers, or canvas-free zoom-through-layers driven by scroll (GSAP ScrollTrigger scrub or plain scroll listener). Use for immersive storytelling, product reveals, and launch pages that need a cinematic depth entrance."
triggers: [tunnel scroll, 3d tunnel, depth scroll, zoom through, immersive scroll, perspective tunnel, scroll tunnel, fly-through]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# tunnel-scroll

> One-line truth: the tunnel works when each layer is a distinct depth plane — flat backgrounds stacked with scale() are not a tunnel, they are a stack of photos.

## When to use it
- Product launches / reveals where entering the scene IS the story (hero zoom-through)
- Immersive brand/storytelling pages: space, underwater, data-center, origin stories
- Short scroll narratives (one tunnel, 600-1200px of travel) — not an entire site

## When NOT to (and what to use instead)
- Conversion pages with one CTA → `landing-funnel` (the tunnel delays the ask)
- Content-dense or docs pages → F-pattern `scan-patterns`
- Sequential feature walkthroughs → `stacking-cards`
- The user's device is low-power or they prefer reduced motion → static hero (this pattern MUST degrade)
- Needs a real 3D scene with lighting/materials → Three.js/R3F, not CSS perspective

## The exact recipe (ordered)
1. **Design the depth planes first** — 4-6 layers max: far backdrop (stars/gradient) → mid silhouettes → near frame → foreground vignette. Each gets a z-depth.
2. **Build the stage**: a `perspective` wrapper; layers absolutely positioned and translated on Z (`translateZ`). Deeper = more negative Z or smaller scale.
3. **Lock height**: tunnel section = `height: 100svh` sticky inside a tall scroll track (e.g. `height: 300svh`). Scroll progress drives zoom, not user patience.
4. **Drive with transform ONLY**: `scale()`, `translate3d()`, `opacity`. Never animate width/height/top/left — layout thrash kills 60fps.
5. **Bind scroll**: GSAP ScrollTrigger `scrub: 1` on the track, or a passive scroll listener computing `progress = scrolled / trackHeight`.
6. **Layer math**: layer i scale = `1 + progress * depth_i` (near layers grow faster); far layers barely move. Opacity fades near layers out past progress 0.7.
7. **End state**: at progress 1 the tunnel resolves to the content — swap to normal flow, don't hold the pin hostage.
8. **Reduced motion**: `prefers-reduced-motion: reduce` → static layered hero, zero scroll binding. Non-negotiable.

## Tokens (copy-paste)
```css
:root {
  --tunnel-bg: #050714;
  --tunnel-glow: #38bdf8;
  --tunnel-glow-2: #a78bfa;
  --tunnel-track: 260svh;     /* scroll travel; 200-300 is the sweet spot */
  --tunnel-layers: 5;
  --tunnel-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --tunnel-radius: 18px;
}
```

## Minimal working pattern (copy-paste)
```html
<section class="tunnel-track">
  <div class="tunnel-sticky">
    <div class="layer far"><!-- deep: gradient + stars --></div>
    <div class="layer mid"><!-- silhouettes -->
      <svg viewBox="0 0 800 200" aria-hidden="true"><path d="M0 180 L120 90 L240 170 L360 60 L480 175 L600 110 L720 165 L800 140 V200 H0 Z" fill="#0e1530"/></svg>
    </div>
    <div class="layer near"><!-- foreground frame -->
      <svg viewBox="0 0 400 300" aria-hidden="true"><circle cx="200" cy="150" r="90" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 10" opacity="0.8"/></svg>
    </div>
    <div class="layer hud"><h1>Enter the deep field.</h1><p>Scroll to fly through.</p></div>
  </div>
</section>
<section class="after"><h2>Destination content</h2><p>The tunnel releases into normal flow here.</p></section>
<style>
.tunnel-track { height: var(--tunnel-track); background: var(--tunnel-bg); }
.tunnel-sticky { position: sticky; top: 0; height: 100svh; overflow: hidden; display: grid; place-items: center; }
.layer { position: absolute; inset: 0; display: grid; place-items: center; will-change: transform, opacity; }
.far { background: radial-gradient(1px 1px at 20% 30%, #fff 50%, transparent 51%),
                   radial-gradient(1px 1px at 70% 20%, #fff 50%, transparent 51%),
                   radial-gradient(1.5px 1.5px at 40% 60%, #fff 50%, transparent 51%),
                   radial-gradient(1px 1px at 85% 55%, #fff 50%, transparent 51%),
                   radial-gradient(900px 600px at 50% 50%, #1b2350 0%, var(--tunnel-bg) 70%); }
.mid svg { width: 100%; align-self: end; }
.near svg { width: min(70vmin, 480px); }
.hud { text-align: center; color: #e2e8f0; }
.hud h1 { font-size: clamp(2rem, 6vw, 3.6rem); letter-spacing: -0.03em; }
.hud p { color: #94a3b8; }
.after { padding: 20vh 1.5rem; text-align: center; background: #0b1024; color: #e2e8f0; }
</style>
<script>
// Plain-scroll driver — no libraries. Progress 0 (tunnel far) → 1 (through).
const track = document.querySelector('.tunnel-track');
const far = document.querySelector('.far');
const mid = document.querySelector('.mid');
const near = document.querySelector('.near');
const hud = document.querySelector('.hud');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function render() {
  if (reduced.matches) { /* layers stay static */ return; }
  const rect = track.getBoundingClientRect();
  const travel = track.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, -rect.top / travel));
  far.style.transform  = `scale(${1 + p * 0.6})`;               // far moves least
  mid.style.transform  = `scale(${1 + p * 2.2})`;
  near.style.transform = `scale(${1 + p * 5.0})`;               // near rushes past
  near.style.opacity   = String(1 - Math.max(0, (p - 0.55) / 0.45));
  hud.style.opacity    = String(1 - Math.min(1, p / 0.35));     // copy exits first
  hud.style.transform  = `translate3d(0, ${p * -60}px, 0)`;
}
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { render(); ticking = false; });
}, { passive: true });
render();
</script>
```
Swap the scroll driver for GSAP when you already ship it:
```js
// gsap + ScrollTrigger (CDN or bundled) — scrub replaces the listener above
// gsap.to('.near', { scale: 6, opacity: 0, ease: 'none',
//   scrollTrigger: { trigger: '.tunnel-track', start: 'top top', end: 'bottom bottom', scrub: 1, pin: '.tunnel-sticky' } });
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| track height | 200–300svh | <180 = rushed; >350 = scroll fatigue |
| layers | 4–6 | more layers = more GPU planes, no added depth |
| near-layer scale | ×4–×6 at p=1 | beyond ×8 edges clip visibly |
| far-layer scale | ×1.3–×1.8 | parallax delta sells depth |
| scrub (GSAP) | 0.5–1.5 | 0 = locked to wheel (harsh); >2 = laggy |
| will-change | transform, opacity only | never on the track itself |
| copy exit | done by p=0.35 | text must clear before zoom peak |

## Common mistakes (✕ hard rules)
- ✕ Animating layout properties (top/left/width) inside the scroll handler — transform only
- ✕ No `prefers-reduced-motion` fallback — users get motion sickness and you get bug reports
- ✕ Layers all scaling at the same rate (reads as one zooming photo, not a tunnel)
- ✕ Scroll listener without rAF throttling or `{ passive: true }`
- ✕ Tunnel covering the whole site instead of one 2-3 viewport chapter
- ✕ Text still legible at p=0.6 when it should have exited (kills immersion, blocks next content)
- ✕ Pinning without `overflow: hidden` on the sticky stage (layer blowout scrollbars)
- ✕ Stars/particles as hundreds of DOM nodes — use one radial-gradient layer or a data-URI

## Definition of done
- [ ] 4+ distinct depth planes with differential scale factors (verified visually)
- [ ] Transform-only animation; no layout thrash in DevTools performance trace
- [ ] `prefers-reduced-motion: reduce` renders a complete static hero
- [ ] Scroll handler is rAF-throttled, passive, and cleans up on unmount/navigation
- [ ] Tunnel resolves into normal flow; no pinned section taller than 300svh
- [ ] 60fps on a mid-tier laptop; no dropped frames in the performance panel
- [ ] Text contrast ≥ 4.5:1 at every scroll position where copy is visible

## Related paradigms
- `scrollytelling` — narrative chapters; the tunnel is its cinematic intro
- `landing-funnel` — use tunnel only as hero garnish, never in place of the funnel
- `stacking-cards` — the standard non-3D alternative for product walkthroughs
- `aurora-mesh` — cheap vivid far-layer backdrop when stars don't fit the brand

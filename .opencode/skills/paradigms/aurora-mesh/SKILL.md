---
name: aurora-mesh
description: "Animated aurora/mesh-gradient hero backgrounds — layered radial gradients, animated via background-position or transform on blurred pseudo-elements, with a grain overlay and a single hue family. Use for hero sections, landing pages, and dark marketing pages that need living color without images or WebGL."
triggers: [aurora background, mesh gradient, animated gradient hero, aurora hero, gradient mesh background, glowing gradient, aurora gradient, living gradient]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# aurora-mesh

> One-line truth: an aurora is 3–5 soft color blobs drifting slowly over a dark base — the moment it looks like a rainbow, you have failed.

## When to use it
- Hero / above-the-fold background for launch pages, dev-tool sites, AI products
- Backdrop for glass panels (`glass-morphism`) or floating nav — aurora is the stage, glass is the actor
- Dark sections that need motion and depth without photography or video

## When NOT to (and what to use instead)
- Light, editorial, print-style pages → `blueprint-technical` or `riso-print`
- Reading surfaces / docs body → plain paper + `surface-textures`; motion behind text exhausts readers
- Needs a real 3D scene → `webgl-3d`
- Brand demands flat color → skip the aurora; a static gradient is cheaper and calmer

## The exact recipe (ordered)
1. **Pick ONE hue family** (e.g. teal→violet, or ember→rose) plus a dark base. Never mix warm and cool families — that is how you get a sunset screensaver.
2. **Build the mesh**: 3–4 `radial-gradient` layers on a dark base color. Large radii (60–80%), `transparent` falloff.
3. **Animate transform/opacity ONLY** — never `background-position` on a huge layer if you can avoid it (paint storm). Best: blobs as `::before`/`::after` pseudo-elements with `filter: blur()` and a slow `translate/scale` keyframe. `background-position` animation is acceptable for a single static-sized layer.
4. **Add grain** — SVG `feTurbulence` noise as a data-URI overlay at low opacity. This kills banding and makes gradients feel printed.
5. **Scrim the text zone** — a dark gradient (`linear-gradient` from the base color) behind headline/CTA so text hits ≥ 4.5:1 everywhere it sits.
6. **Guard reduced motion** — `@media (prefers-reduced-motion: reduce)` pauses all blob animation.
7. **Performance**: `will-change: transform` on animated blobs only, `transform: translateZ(0)` to promote, no animating `filter` itself.

## Tokens (copy-paste)
```css
:root {
  --aurora-base: #070b1a;                 /* near-black navy — deepens any hue family */
  --aurora-a: #22d3ee;                    /* hue 1: cyan    */
  --aurora-b: #818cf8;                    /* hue 2: indigo  */
  --aurora-c: #c084fc;                    /* hue 3: violet  */
  --aurora-glow: rgba(129, 140, 248, .55);
  --aurora-scrim: rgba(7, 11, 26, .62);   /* text-zone scrim */
  --aurora-grain-opacity: .05;
  --aurora-cycle: 18s;                    /* blob drift period */
}
```

## Minimal working pattern (copy-paste)
```html
<header class="hero">
  <div class="aurora" aria-hidden="true">
    <span class="blob blob-a"></span>
    <span class="blob blob-b"></span>
    <span class="blob blob-c"></span>
  </div>
  <div class="hero-inner">
    <h1>Ship the signal.</h1>
    <p>Deploys, metrics and incidents in one calm timeline.</p>
    <a class="cta" href="#start">Start free</a>
  </div>
</header>
<style>
.hero { position: relative; min-height: 100svh; overflow: hidden;
  display: grid; place-items: center; background: var(--aurora-base); color: #f1f5ff;
  font-family: ui-sans-serif, system-ui, sans-serif; }
.aurora { position: absolute; inset: 0; }
.blob { position: absolute; border-radius: 50%; filter: blur(90px); opacity: .8;
  will-change: transform; }
.blob-a { width: 55vmax; height: 55vmax; left: -15vmax; top: -18vmax;
  background: radial-gradient(circle at 40% 40%, var(--aurora-a), transparent 65%);
  animation: drift-a var(--aurora-cycle) ease-in-out infinite alternate; }
.blob-b { width: 50vmax; height: 50vmax; right: -12vmax; top: 5vmax;
  background: radial-gradient(circle at 60% 40%, var(--aurora-b), transparent 65%);
  animation: drift-b calc(var(--aurora-cycle) * 1.25) ease-in-out infinite alternate; }
.blob-c { width: 60vmax; height: 60vmax; left: 25vw; bottom: -28vmax;
  background: radial-gradient(circle at 50% 50%, var(--aurora-c), transparent 65%);
  animation: drift-c calc(var(--aurora-cycle) * 1.5) ease-in-out infinite alternate; }
@keyframes drift-a { to { transform: translate(9vmax, 6vmax) scale(1.15); } }
@keyframes drift-b { to { transform: translate(-8vmax, 7vmax) scale(1.1); } }
@keyframes drift-c { to { transform: translate(6vmax, -8vmax) scale(1.2); } }
/* grain: SVG turbulence noise, no external asset */
.aurora::after { content: ""; position: absolute; inset: 0; opacity: var(--aurora-grain-opacity);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E"); }
/* scrim keeps hero text legible over the brightest blob edge */
.hero-inner { position: relative; z-index: 1; text-align: center; padding: 2rem;
  background: radial-gradient(ellipse 70% 60% at 50% 45%, var(--aurora-scrim), transparent 70%); border-radius: 32px; }
.hero h1 { font-size: clamp(2.6rem, 7vw, 4.5rem); letter-spacing: -0.03em; margin: 0 0 1rem; color: #ffffff; }
.hero p { font-size: 1.15rem; color: #dbe4ff; margin: 0 0 1.75rem; }
.cta { display: inline-block; background: #ffffff; color: #0b1023; font-weight: 650;
  padding: .8rem 1.6rem; border-radius: 999px; text-decoration: none; }
.cta:focus-visible { outline: 3px solid var(--aurora-a); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .blob { animation: none; } }
</style>
```

## Static-only variant (no blobs, pure gradient mesh)
```css
.hero-static { background:
  radial-gradient(1000px 620px at 15% 20%, rgba(34,211,238,.5), transparent 60%),
  radial-gradient(900px 700px at 85% 25%, rgba(129,140,248,.55), transparent 60%),
  radial-gradient(1100px 800px at 50% 100%, rgba(192,132,252,.45), transparent 62%),
  var(--aurora-base); }
```
Use for low-power sections, print stylesheets, or when QA flags jank on integrated GPUs.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| blur radius | 60–120px | higher needs larger blob to avoid edge clipping |
| blob count | 3–4 | 5+ = mud; 2 = flat |
| cycle duration | 14–26s | <10s feels anxious; ease-in-out, alternate |
| grain opacity | .04–.08 | more = dirt, not texture |
| blob opacity | .6–.9 | overlapping alphas compound |
| scrim alpha | .5–.75 under text | verify with contrast tool, not eyeball |
| hues | 1 family, ≤3 stops | cyan→indigo→violet works; cyan+orange never does |

## Common mistakes (✕ hard rules)
- ✕ Animating `filter: blur()` or `width/height` — animate `transform` and `opacity` only
- ✕ Skipping the `prefers-reduced-motion` guard
- ✕ Rainbow across the wheel (red + green + blue blobs) — one hue family, always
- ✕ Text directly on the brightest blob with no scrim — measure ≥ 4.5:1, don't trust your eyes
- ✕ Hard-edged gradient falloffs (banding) — add grain, widen falloff, keep base dark
- ✕ `will-change` on everything — only the blobs that actually animate
- ✕ Aurora behind body copy below the fold — confine it to hero/section backdrops

## Definition of done
- [ ] One hue family; no warm/cool clash; base is near-black
- [ ] Animation is transform/opacity only; `will-change: transform` on blobs
- [ ] `prefers-reduced-motion: reduce` pauses all motion
- [ ] Grain overlay present (SVG data-URI, no extra request)
- [ ] Headline/CTA contrast ≥ 4.5:1 over worst-case blob position
- [ ] Lighthouse/perf: no layout shift from the hero; blobs are absolutely positioned
- [ ] Static fallback considered for print / low-power / reduced-motion

## Related paradigms
- `glass-morphism` — panels that float on this backdrop
- `webgl-3d` — when blobs aren't enough and you need real shaders
- `surface-textures` — grain theory for print-like finishes
- `riso-print` — the opposite mood: bright paper, spot inks, no glow

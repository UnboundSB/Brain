---
name: tactile-3d
description: "CSS/DOM depth without WebGL — layered box-shadow stacks, isometric grids via rotateX/rotateZ, hover tilt from vanilla pointermove JS (~20 lines), and a floating-card depth scale. Use for product cards, hero scenes and feature grids that need physical, touchable depth — reach for webgl-3d only when shaders are required."
triggers: [tactile 3d, css 3d depth, hover tilt card, isometric grid, floating cards, box shadow stack, 3d card tilt, layered shadows depth]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# tactile-3d

> One-line truth: depth is a stack of shadows plus a believable light source — the moment two layers cast shadows in different directions, the illusion collapses.

## When to use it
- Product/feature cards that should feel grabbable (pricing, downloads, integrations)
- Hero scenes: a "floating" dashboard stack, isometric tile world, layered device mock
- Portfolios and marketing pages where WebGL is banned but flat feels dead

## When NOT to (and what to use instead)
- Scroll-driven 3D scenes, GLTF models, particle shaders → `webgl-3d`
- Reading surfaces / dense forms → flat + `elevation-depth` tokens; tilt fights data entry
- Kids/candy tone → `clay-morphism` (puffy, not structural)
- Print-like flat aesthetics → `riso-print` / `blueprint-technical`

## The exact recipe (ordered)
1. **Name your light source** (e.g. top-left, 35°). EVERY shadow in the scene uses the same direction. Shadow offset vector stays proportional to elevation.
2. **Build the depth scale as tokens** — `--depth-1..5` shadow stacks, ambient + key light. Never hand-write a one-off shadow on a card.
3. **Layer physically**: ground plane (floor shadow ellipse), mid layer (object), top layer (highlight / floating chip). Use real `translateZ` inside a `perspective` wrapper for true 3D layering.
4. **Tilt with pointermove** — rotateX/Y max ±8°, lerp or transition for smoothness, reset on pointerleave. Vanilla JS, no library. Skip on touch and reduced-motion.
5. **Isometric scenes**: wrapper `transform: rotateX(60deg) rotateZ(-45deg)`, children stay axis-aligned; height via `translateZ`. Grid lines via repeating-linear-gradient.
6. **Shadow moves with the tilt** — shift the shadow offset opposite the rotation so the object feels lifted, not painted.
7. **Performance**: animate `transform` and `opacity` only; `will-change: transform` on the tilting card; no animating `box-shadow` blur radius every frame (it repaints) — cross-fade two shadow states or translate a pre-rendered pseudo-element.

## Tokens (copy-paste)
```css
:root {
  --t3d-light-x: -1;              /* key light from top-left */
  --t3d-light-y: -1.4;
  --depth-1: 0 1px 2px rgba(16,24,40,.10), 0 1px 3px rgba(16,24,40,.08);
  --depth-2: 0 2px 4px rgba(16,24,40,.10), 0 6px 12px rgba(16,24,40,.12);
  --depth-3: 0 4px 8px rgba(16,24,40,.10), 0 14px 28px rgba(16,24,40,.16);
  --depth-4: 0 8px 16px rgba(16,24,40,.12), 0 28px 56px rgba(16,24,40,.22);
  --depth-5: 0 12px 24px rgba(16,24,40,.14), 0 40px 80px rgba(16,24,40,.28);
  --t3d-tilt-max: 8deg;
  --t3d-persp: 1100px;
  --t3d-float-shadow: 0 30px 60px rgba(16,24,40,.35);
  --t3d-ease: cubic-bezier(.2, .8, .2, 1);
}
```

## Tilt card (copy-paste, complete)
```html
<div class="tilt-wrap">
  <article class="tilt-card" id="tiltCard">
    <span class="chip">NEW</span>
    <h2>Orbit CI</h2>
    <p>Preview environments per pull request, torn down at merge.</p>
    <a href="#orbit">See Orbit →</a>
  </article>
</div>
<style>
.tilt-wrap { perspective: var(--t3d-persp); display: grid; place-items: center; padding: 3rem; }
.tilt-card { position: relative; width: min(340px, 80vw); padding: 1.75rem;
  background: linear-gradient(165deg, #ffffff 0%, #eef1f7 100%);
  border: 1px solid rgba(16,24,40,.08); border-radius: 18px;
  box-shadow: var(--depth-4); transition: box-shadow .35s var(--t3d-ease);
  will-change: transform; transform-style: preserve-3d; }
.tilt-card .chip { position: absolute; top: -12px; right: 18px; background: #4f46e5; color: #fff;
  font-size: .65rem; font-weight: 800; letter-spacing: .12em; padding: .3rem .7rem;
  border-radius: 999px; box-shadow: var(--depth-2); transform: translateZ(34px); }
.tilt-card h2 { margin: 0 0 .5rem; font-size: 1.5rem; transform: translateZ(24px); }
.tilt-card p  { margin: 0 0 1rem; color: #3f4756; transform: translateZ(16px); }
.tilt-card a  { color: #4f46e5; font-weight: 650; text-decoration: none; transform: translateZ(28px); display: inline-block; }
</style>
<script>
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.matchMedia("(pointer: coarse)").matches) return;  // no tilt on touch
  var card = document.getElementById("tiltCard");
  var max = 8, raf = null;
  function onMove(e) {
    var r = card.getBoundingClientRect();
    var px = (e.clientX - r.left) / r.width - 0.5;   // -0.5..0.5
    var py = (e.clientY - r.top) / r.height - 0.5;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      card.style.transform =
        "rotateY(" + px * max * 2 + "deg) rotateX(" + -py * max * 2 + "deg)";
      card.style.boxShadow =
        (-px * 22) + "px " + (18 - py * 18) + "px 48px rgba(16,24,40,.30), var(--depth-2)";
      raf = null;
    });
  }
  function reset() {
    card.style.transform = "rotateY(0) rotateX(0)";
    card.style.boxShadow = "";
  }
  card.parentElement.addEventListener("pointermove", onMove);
  card.parentElement.addEventListener("pointerleave", reset);
})();
</script>
```

## Isometric scene (copy-paste)
```html
<div class="iso-viewport" aria-hidden="true">
  <div class="iso-plane">
    <div class="iso-tile t1"></div><div class="iso-tile t2"></div><div class="iso-tile t3"></div>
    <div class="iso-block b1"></div><div class="iso-block b2"></div>
  </div>
</div>
<style>
.iso-viewport { perspective: 1200px; height: 340px; overflow: hidden; display: grid; place-items: center; }
.iso-plane { position: relative; width: 260px; height: 260px; transform-style: preserve-3d;
  transform: rotateX(58deg) rotateZ(-45deg); }
.iso-tile { position: absolute; width: 120px; height: 120px; background: #eef1f7;
  border: 1px solid #c9d1e0; }
.t1 { left: 0; top: 0; } .t2 { left: 140px; top: 0; } .t3 { left: 0; top: 140px; }
.iso-block { position: absolute; width: 120px; height: 120px; background: #4f46e5;
  box-shadow: 0 0 0 1px #3730a3; transform: translateZ(48px); }
.b1 { left: 0; top: 0; background: linear-gradient(160deg,#6366f1,#4338ca); }
.b2 { left: 140px; top: 140px; background: linear-gradient(160deg,#818cf8,#4f46e5); transform: translateZ(24px); }
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| tilt max | 5–10deg | >12° breaks the card metaphor |
| perspective | 900–1400px | lower = more dramatic foreshortening |
| translateZ chip | 20–40px | more = "popping off" the card |
| depth shadows | use token scale only | ad-hoc shadows drift off the light axis |
| iso rotate | rotateX(55–62deg) rotateZ(-45deg) | classic dimetric-ish look |
| float shadow alpha | .25–.35 | must stay under text legibility floor |
| hover transition | .3–.45s ease | box-shadow ok on transition, not per-frame |

## Common mistakes (✕ hard rules)
- ✕ Two light directions in one scene (one shadow leans left, another straight down)
- ✕ Animating `box-shadow` every pointermove frame — toggle via transition or move a pseudo-element instead
- ✕ Tilt on touch devices or under `prefers-reduced-motion` — guard both
- ✕ `preserve-3d` children with overflow:hidden on the card — it flattens translateZ
- ✕ Text on tiltable cards below 4.5:1 at the tilt extreme angle — contrast-test the rotated state
- ✕ translateZ without a `perspective` ancestor (flat render, "why isn't this working")
- ✕ Depth-5 shadows on dense grids of small cards — reserve the top of the scale for modals/heros

## Definition of done
- [ ] Single, named light direction; all shadows agree with it
- [ ] Depth expressed via the `--depth-*` token scale, no rogue shadows
- [ ] Tilt ≤ ±10°, pointermove-driven, rAF-throttled, reset on leave
- [ ] Reduced-motion and coarse-pointer guards present
- [ ] `will-change: transform` only on actively tilting elements
- [ ] Text on cards still ≥ 4.5:1 at max tilt
- [ ] No layout shift — tilt never changes document flow

## Related paradigms
- `webgl-3d` — when you need real geometry, shaders or GLTF; this skill is the CSS ceiling
- `elevation-depth` — the shadow-token system tactile-3d consumes
- `clay-morphism` — soft puffy depth for friendly consumer UI, not structural scenes
- `glass-morphism` — pair: glass floats at depth-3 above an aurora backdrop

---
name: Explode Effects & Exploded Views
description: Build "explode" and exploded-view effects for websites — pinned scroll-driven product teardowns (parts separate, callouts appear, then reassemble), exploding text into letters/particles, exploding image tiles and grids, shatter/dispersion fragment shaders, exploding GLTF 3D models, and exploded SVG/technical diagrams. Use when the user asks for an explode effect, exploded view, exploded scroll, teardown, disassemble/reassemble animation, particle explosion, shatter effect, burst text, or scroll product breakdown.
triggers: [explode effect, exploded view, teardown, particle burst, shatter, disassemble, text explosion, product explode, image tiles, gltf explode]
license: MIT
metadata:
  tags: [frontend, motion, scroll, explode, 3d, gsap, threejs]
---

# Explode Effects & Exploded Views

"Explode" on the web means one of two families:

1. **Exploded view** — parts of one object separate along meaningful axes (product teardown / assembly diagram), usually driven by scroll, with callouts, then optionally reassemble.
2. **Explosion / burst** — content breaks apart into fragments (letters, tiles, particles) and disperses, either as a hover/click moment or a scroll transition.

They share mechanics: **decompose → offset parts along vectors → stagger → optionally reverse**. Pick the right variant, build it around real content, and always provide a graceful fallback.

## Choose the variant

| Variant | Best for | Tech | Reference |
|---|---|---|---|
| Pinned exploded-view scroll | Hardware/product launch, engineering, architecture | Layered images or DOM parts + GSAP ScrollTrigger pin/scrub | `references/recipes.md#1-pinned-exploded-view-scroll-image-layers` |
| Exploded GLTF model | Real 3D product, machinery, furniture | Three.js/R3F, traverse meshes, animate positions along explosion vector | `references/recipes.md#5-exploding-a-gltf-model-threejs` |
| Exploding text | Hero headlines, section transitions, 404 | Split into spans, GSAP/CSS/WAAPI, optional canvas particles | `references/recipes.md#3-exploding-text` |
| Exploding image tiles | Hero image/grid breaking apart on scroll or click | Canvas or DOM tiles with displacement vectors + rotation | `references/recipes.md#4-exploding-image-tiles-and-grids` |
| Shatter / dispersion shader | Artistic hero, image transitions, high-impact landing sections | WebGL fragment shader (Three.js, OGL, Curtains, Pixi) | `references/recipes.md#6-shatterdispersion-shader` |
| Exploded SVG / technical diagram | Blueprint-style product or process explanation | SVG groups + CSS/GSAP transforms, callout lines | `references/recipes.md#7-exploded-svg-diagram` |
| Explosion as transition | Page/section change, "delete" metaphor, game feel | Canvas particles or DOM particles; ~600–900ms | `references/recipes.md#8-particle-burst-canvas` |

More code for every variant (including React/R3F, cross-section clipping, callout timing and performance tips) lives in [`references/recipes.md`](references/recipes.md).

## The exploded-view scroll pattern (most requested)

**Structure:** a tall scroll section (`height: 300–400vh`) with an inner `position: sticky; top: 0; height: 100svh` stage. Inside, one wrapper per part (use PNG/WebP layers, or SVG groups, or separate DOM cards) sharing the same coordinate space. A timeline pins the section and scrubs:

```js
gsap.registerPlugin(ScrollTrigger);
const tl = gsap.timeline({
  scrollTrigger: { trigger: '.explode', start: 'top top', end: '+=300%', scrub: 1, pin: true, anticipatePin: 1 },
});
// Phase 1 (0 → 0.35): parts spread along their axes
tl.to('.part', {
  x: (i, el) => +el.dataset.x, y: (i, el) => +el.dataset.y,
  rotation: (i, el) => +el.dataset.r || 0, scale: (i, el) => +el.dataset.s || 1,
  ease: 'power2.inOut', stagger: 0.04,
}, 0);
// Phase 2 (0.3 → 0.7): callouts & labels fade/slide in, lines draw
tl.from('.callout', { autoAlpha: 0, y: 14, stagger: 0.06, ease: 'power2.out' }, 0.3);
// Phase 3 (0.75 → 1): reassemble (optional)
tl.to('.part', { x: 0, y: 0, rotation: 0, scale: 1, ease: 'power2.inOut', stagger: { each: 0.03, from: 'end' } }, 0.78);
tl.to('.callout', { autoAlpha: 0, duration: 0.12 }, 0.74);
```

Design rules that make it feel expensive instead of gimmicky:
- **Meaningful axes.** Parts should spread along the axis that explains them (layers upward, screws outward, battery down). Add tiny rotations (≤ 10–15°) and scale changes (0.9–1.1) for depth; avoid random scatter unless the concept is chaotic.
- **Keep a ghost of the assembled object** (10–20% opacity silhouette or center rail/guide lines) so viewers understand the spatial relationship.
- **Stagger from center outward**, or by layer; total spread should finish in the first third of scroll so the exploded state holds long enough to read.
- **Callouts appear only when parts reach their exploded positions**, with a thin leader line (SVG `stroke-dasharray` draw) and short label + one-line benefit. Cap at 4–6 callouts; on mobile show 2–3 or hide labels and keep the motion.
- **Reassemble at the end** only if it adds closure (or loops into the next section). Reassembly is the payoff — mirror easing and reverse stagger (`from: 'end'`).
- **Scroll length**: 300–400vh for spread + hold + reassemble; more parts ≠ more scroll. Keep pin under ~5 viewports.
- **No scroll-jacking:** pin + scrub only; next section follows normally. Provide `prefers-reduced-motion` final (assembled or exploded static with labels) and mobile layout with fewer parts/faster pin.
- **Assets:** export layers at 1.5–2× display size as WebP/AVIF with transparency, consistent canvas and DPR, preload the first frame/assembled image. If using AI-generated product renders, generate each part on the same background/angle or cut out cleanly, and verify alignment layer by layer.

**DOM vs canvas for 2D:** DOM layers are sharp, accessible, inspectable and easy to lay out responsively — ideal up to ~15 parts. For 30+ fragments, per-pixel displacement or real shattering, use Canvas 2D or WebGL (`references/recipes.md#4-exploding-image-tiles-and-grids`). For crisp product parts prefer layered exports; for organic shatter prefer shaders.

## Exploding text

- Split only visual text; keep the original string in an `aria-label` on the heading and mark split spans `aria-hidden="true"` so screen readers don't spell letters. Or keep text intact and animate a duplicate overlay.
- Wrap each letter in a clipped span (`display: inline-block; overflow: hidden` optional). Animate `y`, `rotation`, `scale`, `opacity` with stagger from center or random; `gsap.from` for entrance, on scroll or hover for explosion.
- For a **real burst**, switch to canvas when the text dissolves into >100 particles (`references/recipes.md#8-particle-burst-canvas`): sample text pixels on an offscreen canvas, spawn particles at opaque pixels, give each an outward velocity + gravity + fade.
- Keep body copy out of the burst; use it for short display text (≤ 8 words). Respect reduced motion (static headline) and restore state on focus/hover end.

## Exploding tiles / images

- Grid of DOM or canvas tiles; assign each tile a direction vector from the explosion center + randomness; animate `x, y, rotation, opacity` with distance-based stagger. On release, `gsap.to(..., { x: 0, y: 0 })` or rebuild.
- Scroll version: pin the image, map scroll progress to **displacement amount** (0→1) so tile explosion is fully scrubbable and reversible — better than a one-shot animation for storytelling.
- Canvas version: draw the image sliced into cells, offset each cell by `vector * progress * maxDistance`, optional rotation around cell center via `ctx.translate/rotate`. Pixelate edge cases by overlapping tiles slightly.
- WebGL version: single plane + shader offset per tile (`floor(uv * grid)`), giving thousands of tiles at 60fps; see the shader recipe.

## 3D model explode (Three.js / R3F)

- Load a GLTF/GLB whose parts are separate meshes/nodes (named: `shell`, `battery`, `screws`). Compute each mesh's center and an explosion direction = normalize(center − modelCenter) × layer factor + per-part override from a parts config.
- Animate `mesh.position` from original to `original + dir * distance * progress` (with per-part delays), either by scroll progress or a timeline. For R3F, mutate refs in `useFrame` or use `@react-spring/three` / `maath.damp`; do not set React state per frame.
- Keep original positions in a map for reset; allow part hover (raycast) to highlight + show callout. For glass/transparent layers set `depthWrite: false` or sort explicitly. Enable `transparent` + careful render order for layered products.
- Studio lighting: `Environment` (HDRI preset or RoomEnvironment) + soft key light + contact shadows; pure PBR materials (metalness/roughness) sell "real product". DPR capped at 2, pause rendering offscreen, fall back to a static render/poster on low-end/reduced-motion.

## Motion & taste rules

- Easing: `power2.inOut` / `power3.inOut` / `expo.inOut` for scrub; `power3.out` for instant bursts. Scrub values 0.5–1.2; reduce or remove smoothing when Lenis is active.
- Timing for click/hover bursts: 500–900ms total, with 60–80% of movement happening early. Longer than 1s feels broken.
- **Less is more:** one exploded-view moment per page is usually enough; pair with quiet surrounding sections. If everything explodes, nothing stands out.
- Make it interactive if cheap: drag a slider or scroll to control "explode amount"; hover parts to reveal callouts; click to reassemble. Keep keyboard equivalents (a range input is a great accessible explode controller).
- Accessibility: final/readable state without JS; reduced motion static; pause/stop on hidden tab; no rapid flashing; pointer events only on real controls; callouts are real text in DOM (not baked into images) for screen readers/SEO.
- Performance: composite-only transforms in DOM; preload layered assets; `will-change` removed after setup for non-scroll loops; canvas DPR `Math.min(devicePixelRatio, 2)`; test on a mid-range phone where the pinned DOM may stutter if layers are huge (serve `srcset`-sized layers and consider disabling the pin below 640px).

## Related skills

- `scroll-motion` — ScrollTrigger + Lenis setup, pin/scrub, image sequences, reduced motion.
- `webgl-3d` — Three.js/R3F setup, GLTF loading, shaders.
- `site-interactions` — hover/cursor/click bursts, text effects, transitions.
- `frontend-design` — where this effect fits in the overall direction.

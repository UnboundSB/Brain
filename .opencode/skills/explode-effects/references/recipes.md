# Explode effect recipes

All recipes are self-contained and assume GSAP + ScrollTrigger are loaded (see `scroll-motion/references/gsap-lenis.md`). Every recipe includes a reduced-motion fallback.

---

## 1. Pinned exploded-view scroll (image layers)

**HTML**
```html
<section class="explode" aria-labelledby="explode-title">
  <div class="explode-stage">
    <h2 id="explode-title" class="explode-title">Inside the X1</h2>
    <div class="parts" aria-hidden="true">
      <!-- data-x / data-y in px at final exploded position; data-r degrees; data-s scale -->
      <img class="part" src="img/part-back.webp" data-x="0" data-y="-180" alt="">
      <img class="part" src="img/part-board.webp" data-x="-140" data-y="40" data-r="-6" alt="">
      <img class="part" src="img/part-battery.webp" data-x="150" data-y="70" data-r="5" alt="">
      <img class="part" src="img/part-shell.webp" data-x="0" data-y="210" data-s="1.04" alt="">
    </div>
    <ul class="callouts">
      <li class="callout" style="--x: 62%; --y: 22%"><strong>Aerospace shell</strong><span>40% lighter magnesium alloy</span></li>
      <li class="callout" style="--x: 30%; --y: 52%"><strong>Dual-cell battery</strong><span>18 hours of use</span></li>
    </ul>
    <img class="explode-poster" src="img/assembled.webp" alt="The X1 assembled" />
  </div>
</section>
```
The `.explode-poster` is the accessible, no-JS/mobile/reduced-motion representation. When JS enhancements run, hide it visually or fade it out as layers take over — all real descriptive text still lives in the callouts/DOM.

**CSS**
```css
.explode { height: 360vh; position: relative; }
.explode-stage { position: sticky; top: 0; height: 100svh; overflow: clip; display: grid; place-items: center; }
.parts { position: relative; width: min(70vw, 560px); aspect-ratio: 1; }
.part { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; will-change: transform; }
.explode-title { position: absolute; top: clamp(16px, 5vh, 56px); left: clamp(16px, 5vw, 64px); margin: 0; }
.callouts { list-style: none; margin: 0; padding: 0; position: absolute; inset: 0; pointer-events: none; }
.callout { position: absolute; left: var(--x); top: var(--y); max-width: 220px; }
.callout::before { content: ""; position: absolute; left: -56px; top: 10px; width: 48px; height: 1px; background: currentColor; }
.explode-poster { position: absolute; width: min(70vw, 560px); }
/* JS adds .is-animated to hide poster once GSAP has taken over */
.explode.is-animated .explode-poster { display: none; }

@media (prefers-reduced-motion: reduce), (max-width: 640px) {
  .explode { height: auto; }
  .explode-stage { position: relative; height: auto; padding: 64px 20px; }
  .explode-poster { position: static; display: block; }
  .parts { display: none; }
  .callouts { position: static; display: grid; gap: 12px; margin-top: 24px; }
  .callout { position: static; max-width: none; }
  .callout::before { display: none; }
}
```

**JS**
```js
const section = document.querySelector('.explode');
const mm = gsap.matchMedia();
mm.add('(min-width: 641px) and (prefers-reduced-motion: no-preference)', () => {
  section.classList.add('is-animated');
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true },
  });
  // spread (first 34% of scroll)
  tl.to('.part', {
    x: (i, el) => +el.dataset.x, y: (i, el) => +el.dataset.y,
    rotation: (i, el) => +el.dataset.r || 0, scale: (i, el) => +el.dataset.s || 1,
    duration: 3.4, stagger: 0.25,
  }, 0)
  // hold + callouts (34% → 70%)
  .fromTo('.callout', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1.2, stagger: 0.5 }, 3.6)
  .to({}, { duration: 2.0 }) // hold fully exploded
  // reassemble (78% → 100%)
  .to('.part', { x: 0, y: 0, rotation: 0, scale: 1, duration: 2.2, stagger: { each: 0.15, from: 'end' } }, 8.0)
  .to('.callout', { autoAlpha: 0, duration: 0.6, stagger: 0.05 }, 8.0);
  // timeline total duration = 10.2 → sections correspond to fractions above
  tl.set({}, {}, 10.2); // pad if needed so scroll maps to the full 10.2 units
  return () => section.classList.remove('is-animated');
});
```
The timeline is **time-based internally** but scrubbed by scroll, so durations are just proportions (sum ≈ scroll length). `scrub` makes it reversible. If parts misalign on resize, use percentage-based `data-x/y` with a shared scale variable, or call `ScrollTrigger.refresh()`.

**Callout leader lines (optional):** position an SVG overlay covering `.parts` and draw a line from each callout to its part as callouts appear:

```js
const svg = document.querySelector('.leader-lines');
// <line data-for="battery" x1 y1 x2 y2> — animate stroke-dashoffset or scaleX
```

**Tip — horizontal explode:** for wide products (keyboard, skateboard, camera) use a tall pin and spread along X; for phones/headphones spread along Y and slightly scale each layer. Add a soft floor shadow that splits into two shadows during explosion to fake depth.

**Tip — ghost silhouette:** keep a `.part-ghost` image at opacity 0.12–0.2, not animated, behind the other parts, so the assembled outline stays visible.

---

## 2. Exploded view without pinning (auto-play once, or click-driven)

If a long pin is not desired, play the timeline once when the section enters view:

```js
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } })
  .to('.part', { x: (i, el) => +el.dataset.x, y: (i, el) => +el.dataset.y, rotation: (i, el) => +el.dataset.r || 0, duration: 1.1, stagger: 0.06 })
  .from('.callout', { autoAlpha: 0, y: 12, stagger: 0.08, duration: 0.4 }, '-=0.4');

ScrollTrigger.create({ trigger: '.explode', start: 'top 60%', once: true, onEnter: () => tl.play() });
document.querySelector('.explode-toggle')?.addEventListener('click', () => tl.reversed(!tl.reversed()));
```

Give the toggle a real label (`aria-pressed`) and a visible exploded/assembled state. A range slider mapped to `tl.progress(Number(slider.value))` is the most accessible interactive version.

---

## 3. Exploding text

### 3a. Entrance (letters assemble / scatter-in) and hover burst with DOM spans
```html
<h1 class="burst-title" aria-label="Boom">Boom</h1>
```
```js
function splitChars(el) {
  const text = el.getAttribute('aria-label') || el.textContent;
  el.textContent = '';
  const frag = document.createDocumentFragment();
  for (const ch of [...text]) {
    const span = document.createElement('span');
    span.className = 'char';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    frag.appendChild(span);
  }
  el.appendChild(frag);
  return [...el.querySelectorAll('.char')];
}
const title = document.querySelector('.burst-title');
const chars = splitChars(title);
const n = chars.length;
gsap.set(chars, { willChange: 'transform, opacity' });
// entrance: fly in from random
gsap.from(chars, {
  x: () => gsap.utils.random(-260, 260), y: () => gsap.utils.random(-120, 120),
  rotation: () => gsap.utils.random(-90, 90), scale: () => gsap.utils.random(0.2, 1.6), autoAlpha: 0,
  duration: 1.1, ease: 'expo.out', stagger: { each: 0.03, from: 'center' },
  scrollTrigger: { trigger: title, start: 'top 85%', once: true },
});
// hover burst
title.addEventListener('pointerenter', () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.to(chars, {
    x: (i) => (i - (n - 1) / 2) * 14 + gsap.utils.random(-22, 22),
    y: () => gsap.utils.random(-34, 34), rotation: () => gsap.utils.random(-24, 24),
    duration: 0.45, ease: 'power2.out', stagger: { each: 0.012, from: 'center' },
    onComplete: () => gsap.to(chars, { x: 0, y: 0, rotation: 0, duration: 0.7, ease: 'elastic.out(1, 0.5)', stagger: 0.01, clearProps: 'willChange' }),
  });
});
```
CSS: `.burst-title { display: flex; flex-wrap: wrap; justify-content: center; overflow: visible; } .char { display: inline-block; }` (do not use `overflow: hidden` if letters fly outside).

### 3b. Canvas particle text burst (letters dissolve into particles)
- Draw text to an offscreen canvas with the chosen font at device resolution; sample every 3–4 px for non-transparent pixels; each sample becomes a particle `{x, y, vx, vy, size, color, life}`.
- On trigger (click/hover/scroll progress), spawn particles with velocity = normalized(sample − center) × random(4–14) + random jitter, gravity ~0.15, drag 0.98, fade after 60% life. Draw in `requestAnimationFrame` using `globalAlpha`.
- Hide the real DOM text after sampling (or overlay canvas on top of it) and draw each frame with `ctx.clearRect`. Pause rAF when tab hidden or section offscreen. Cap particles at ~6k on mobile (`step = 5–6`).
- Alternative: render the real text, hide it, let canvas draw the particles while leaving a static accessible `<h1 class="sr-only">` for assistive tech.

### 3c. CSS-only letter hover (lightweight)
```css
.burst-hover { display: inline-flex; }
.burst-hover span { display: inline-block; transition: transform .35s cubic-bezier(.34,1.56,.64,1); }
.burst-hover:hover span { transform: translateY(-6px) rotate(var(--r, 0deg)); }
```
For per-letter randomness in CSS only, set `--r` inline per span; skip when reduced motion via media query.

---

## 4. Exploding image tiles and grids

### 4a. Canvas tiles (scroll-scrubbed or click)
```js
const canvas = document.querySelector('#tiles');
const ctx = canvas.getContext('2d');
const img = new Image();
img.src = 'hero.webp';
let cols = 10, rows = 7, tiles = [];
let progress = 0, target = 0; // 0 = whole, 1 = fully exploded

function layout() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tw = rect.width / cols, th = rect.height / rows;
  // cover-crop source rect
  const scale = Math.max((tw * cols) / img.naturalWidth, (th * rows) / img.naturalHeight);
  const sw = rect.width / scale, sh = rect.height / scale;
  const sx0 = (img.naturalWidth - sw) / 2, sy0 = (img.naturalHeight - sh) / 2;
  tiles = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = (c + 0.5) / cols - 0.5, cy = (r + 0.5) / rows - 0.5;
    const len = Math.hypot(cx, cy) || 1;
    tiles.push({
      c, r, tw, th,
      sx: sx0 + (c / cols) * sw, sy: sy0 + (r / rows) * sh, sw: sw / cols, sh: sh / rows,
      dx: (cx / len) * (0.55 + Math.random() * 0.45), dy: (cy / len) * (0.55 + Math.random() * 0.45),
      rot: (Math.random() - 0.5) * 0.9, delay: Math.hypot(cx, cy) * 0.5 + Math.random() * 0.2,
    });
  }
}
function draw() {
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = '#0a0a0a'; ctx.fillRect(0, 0, rect.width, rect.height);
  for (const t of tiles) {
    const p = gsap.utils.clamp(0, 1, (progress - t.delay * 0.35) / 0.65);
    const e = p * p * (3 - 2 * p);
    const x = t.c * t.tw + t.dx * e * rect.width * 0.55;
    const y = t.r * t.th + t.dy * e * rect.height * 0.55;
    ctx.save();
    ctx.globalAlpha = 1 - e * 0.85;
    ctx.translate(x + t.tw / 2, y + t.th / 2);
    ctx.rotate(t.rot * e);
    ctx.drawImage(img, t.sx, t.sy, t.sw, t.sh, -t.tw / 2 - 0.5, -t.th / 2 - 0.5, t.tw + 1, t.th + 1);
    ctx.restore();
  }
}
function tick() {
  progress += (target - progress) * 0.12;
  draw();
  if (Math.abs(target - progress) > 0.0005) requestAnimationFrame(tick);
}
img.decode().then(() => { layout(); draw(); });
addEventListener('resize', () => { layout(); draw(); });
// Scroll-scrub: map section progress → target
ScrollTrigger.create({
  trigger: '.tiles-section', start: 'top top', end: '+=200%', pin: true, scrub: true,
  onUpdate: (self) => { target = self.progress; if (!ticking()) tick(); },
});
```
Add `-0.5/+1` overlap in the destination rect to hide seams; for a transparent background don't fill the canvas. For scroll scrubbing, skip the lerp and set `progress = target` directly in `onUpdate` for zero latency (the lerp adds lag on top of scrub smoothing).

### 4b. DOM tiles (simpler, accessible)
Build tiles as absolutely positioned divs with `background-image` + `background-position` (or `<img>` clipped by wrapper). Set each tile's CSS vars `--dx, --dy, --dr` based on its offset from the center. Then:
```js
gsap.to('.tile', {
  x: (i, el) => +el.dataset.dx, y: (i, el) => +el.dataset.dy,
  rotation: (i, el) => +el.dataset.dr, opacity: 0,
  duration: 0.9, ease: 'power3.out', stagger: { each: 0.015, from: 'center' },
});
```
Use DOM tiles when you want SEO-visible captions/text over the image and ≤ 60 tiles; use canvas/WebGL for fine grids or full-screen shatters.

### 4c. Hover "shatter and reform" grid
On pointerenter of a tile, nudge neighbors away slightly using a spring or GSAP `quickTo`; on leave, return. Keeps the image readable while adding tactility.

---

## 5. Exploding a GLTF model (Three.js)

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
loader.load('/models/drone.glb', (gltf) => {
  const model = gltf.scene;
  model.scale.setScalar(0.5); // fit camera
  scene.add(model);

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const parts = [];
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.userData.origin = obj.position.clone();
    // Direction from model center to the part's center, in the model's local space
    const partCenter = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
    const dir = partCenter.sub(center).normalize();
    // Optional per-node overrides keyed by mesh name
    const overrides = { Battery: new THREE.Vector3(0, 0, 1.4), Shell_Top: new THREE.Vector3(0, 1, 0) };
    if (overrides[obj.name]) dir.copy(overrides[obj.name]);
    obj.userData.dir = dir;
    parts.push(obj);
  });

  let progress = 0;
  function updateExplode() {
    for (const part of parts) {
      const p = THREE.MathUtils.smoothstep(progress, 0, 1);
      part.position.copy(part.userData.origin).addScaledVector(part.userData.dir, p * 1.6);
    }
  }
  // ScrollTrigger scrub → progress 0..1
  // gsap.to({ p: 0 }, { p: 1, scrollTrigger: { scrub: true, ... }, onUpdate() { progress = this.targets()[0].p; updateExplode(); } })
});
```
Practical notes:
- If the GLB is one merged mesh, you can't move parts separately — re-export from Blender with each part as its own object (apply transforms; keep names), or use a vertex-shader explosion: pass each vertex's part center as an attribute and offset in the vertex shader along `normalize(position - center)`.
- Depth sorting: for transparent parts set `material.transparent = true; material.depthWrite = false` and set `renderOrder` manually. `side: THREE.DoubleSide` for thin shells.
- Good explosion directions often come from the part's **local normal** (screws along their axis, panels along ±Y/±X) rather than radial from the center. Export custom normals/axes or hardcode overrides by name.
- Combine with callouts: project each part's world position to screen (`vector.project(camera)`) each frame and position HTML labels; hide when behind camera. Cap labels on mobile.
- R3F version: `useGLTF`, `useMemo` to compute parts + directions from scene, update refs in `useFrame` damping toward target explode amount driven by scroll (`useScroll` from `@react-three/drei`) or a shared store. Avoid `setState` per frame.
- Always add a poster/static render fallback and skip interaction/canvas on reduced motion or when WebGL is unavailable.

---

## 6. Shatter/dispersion shader

Tile-displacement fragment shader on a plane (works with Three.js, OGL, Curtains, or any WebGL setup). Combined with a CSS scroll progress uniform `uProgress` 0→1:

```glsl
// vertex
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
```
```glsl
// fragment
precision highp float;
uniform sampler2D uTexture;
uniform float uProgress;
uniform vec2 uGrid;      // e.g. vec2(12.0, 8.0)
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 gridUv = vUv * uGrid;
  vec2 id = floor(gridUv);
  vec2 f = fract(gridUv) - 0.5;
  float rnd = hash(id);
  float rnd2 = hash(id + 17.3);

  // per-tile delay: 0..0.5, center-weighted or random
  float delay = rnd * 0.45 + distance(vUv, vec2(0.5)) * 0.25;
  float p = clamp((uProgress - delay) / (1.0 - delay - 0.05), 0.0, 1.0);
  float e = p * p * p; // ease-in explosion

  // direction: from center outward + randomness
  vec2 dir = normalize(vUv - 0.5 + (vec2(rnd, rnd2) - 0.5) * 0.8);
  vec2 offset = dir * e * 0.9;               // up to 0.9 uv
  float angle = (rnd2 - 0.5) * 6.283 * e;    // rotate around tile center

  // rotate fragment around tile center and move with tile
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 local = rot * f;
  vec2 uv = (id + 0.5 + local) / uGrid + offset;
  uv = clamp(uv, 0.001, 0.999);

  vec3 col = texture2D(uTexture, uv).rgb;
  // tile edge gap as it separates
  float gap = smoothstep(0.5, 0.47 - e * 0.2, max(abs(local.x), abs(local.y)));
  float alpha = 1.0 - smoothstep(0.75, 1.0, e) * smoothstep(0.0, 1.0, p); // fade near end
  col *= mix(1.0, 0.35, e * 0.5);
  gl_FragColor = vec4(col * (gap * alpha), alpha);
  // use: blending: THREE.NormalBlending, transparent: true, depthWrite: false
}
```
- Use `uTexture` as a `CanvasTexture` or `TextureLoader`; set `texture.colorSpace = THREE.SRGBColorSpace`.
- Grid cell aspect: multiply `uGrid` so cells are roughly square (e.g. `uGrid = vec2(round(cols), round(cols * height / width))`).
- Add grain/glitch for a "dispersion" look: sample the texture three times with tiny offsets scaled by `e` for RGB split.
- For pixel dispersion (dust), blend in a lower mip or random offset noise; for a true particle system, switch to instanced quads.
- A more organic shard look can be done with a Voronoi cell pattern instead of a rectangular grid: `id`/`f` from the nearest Voronoi feature point (precompute jittered points in shader). Keep it simple first.

---

## 7. Exploded SVG diagram

Great for blueprint/technical themes (`site-themes` #28) and crisp at any size.

```html
<svg class="diagram" viewBox="0 0 600 400" role="img" aria-labelledby="diag-title diag-desc">
  <title id="diag-title">Exploded view of the sensor stack</title>
  <desc id="diag-desc">Housing, circuit board, battery and base separated vertically.</desc>
  <g class="diag-part" data-y="-60">
    <!-- housing paths -->
  </g>
  <g class="diag-part" data-y="-20"><!-- PCB --></g>
  <g class="diag-part" data-y="20"><!-- battery --></g>
  <g class="diag-part" data-y="60"><!-- base --></g>
  <g class="diag-lines" stroke="currentColor" stroke-width="1" fill="none" stroke-dasharray="4 4">
    <path d="M300 120 V 360" />
  </g>
</svg>
```
```js
gsap.fromTo('.diag-part', { y: 0 }, {
  y: (i, el) => +el.dataset.y, ease: 'power2.inOut', stagger: 0.08,
  scrollTrigger: { trigger: '.diagram', start: 'top 70%', end: '+=150%', scrub: 1, pin: false },
});
gsap.from('.diag-lines path', { drawSVG: '0%' }); // DrawSVG is free in GSAP 3.13+; or animate strokeDashoffset manually
```
CSS supports `transform-box: fill-box; transform-origin: center;` on SVG groups so rotations behave around each part's own center. Keep `<title>`/`<desc>` and avoid animating the whole SVG's `viewBox`; scale down on mobile with `max-width: 100%`.

---

## 8. Particle burst (canvas)

For click bursts, confetti-like celebration, or text/dot explosions.

```js
function burst(canvas, x, y, { count = 80, colors = ['#ff5ca8', '#ffd43b', '#3a6bff'], power = 9 } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  if (canvas.width !== rect.width * dpr) { canvas.width = rect.width * dpr; canvas.height = rect.height * dpr; }
  const parts = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const v = power * (0.35 + Math.random() * 0.9);
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, size: 2 + Math.random() * 5,
      color: colors[(Math.random() * colors.length) | 0], life: 1, decay: 0.012 + Math.random() * 0.02, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3 };
  });
  let raf;
  const start = performance.now();
  function frame(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    let alive = 0;
    for (const p of parts) {
      p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
      if (p.life <= 0) continue;
      alive++;
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    if (alive > 0 && now - start < 3000) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, rect.width, rect.height);
  }
  cancelAnimationFrame(canvas._raf); canvas._raf = raf = requestAnimationFrame(frame);
}
```
For a **particle text explosion**, replace random angles with per-particle vectors sampled from rendered text. Respect reduced motion (skip burst or show a simple fade), pointer-events none on the canvas overlay, and clean up rAF when hidden.

---

## 9. AI/asset-generation prompts for layered exploded visuals

When you need product layers (instead of source 3D files), generate each layer separately and composite:
- "Studio product render of [part], isolated on pure black/transparent background, same camera angle and scale as [the other parts], soft top-left key light, photorealistic, no text, no shadow on background."
- Keep a consistent seed/camera description across parts; generate a full assembled reference first, then each layer referencing it (image-to-image) so alignment matches.
- Prefer exporting layers from real 3D/CAD when possible; AI layers need manual alignment and may not share a true coordinate system.

## 10. Performance checklist for explode effects

- [ ] Layers optimized (WebP/AVIF, ≤ 1600px on desktop, `srcset`; total layer payload < 1.5MB; preload assembled poster/layer 1).
- [ ] Only `transform` and `opacity` animated on DOM; `filter: drop-shadow` on many large layers is expensive — prefer baked shadows or one container.
- [ ] Canvas DPR capped at 2; pause when offscreen; `prefers-reduced-motion` bypasses animation and shows static exploded/assembled poster + callouts.
- [ ] Pin cleanup on route change; GSAP `matchMedia` handles resize/responsive variants; `ScrollTrigger.refresh()` after images.
- [ ] WebGL: renderer paused offscreen, pixel ratio capped, post-processing minimal, geometry/material disposed on unmount, fallback poster if context creation fails.
- [ ] Mobile check: if FPS drops, reduce part count/layer resolution, shorten pin, or switch to autoplay-once without pinning.
- [ ] Text content (callouts, headings) remains in the DOM, readable without JS, and not baked into images only.

# GSAP + ScrollTrigger + Lenis cookbook

## Installation

**CDN (prototype / no build)**
```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
<!-- optional free plugins: SplitText, Flip, Observer, Draggable -->
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/SplitText.min.js"></script>
<!-- Lenis 1.x -->
<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>
```
**npm / Vite / React**
```bash
npm i gsap lenis
```
```js
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react'; // optional React hook
import Lenis from 'lenis';
gsap.registerPlugin(ScrollTrigger, useGSAP);
```
License: GSAP is free for everyone incl. all plugins under the standard license (since 2025 / Webflow); do not use it to build a competing no-code visual animation builder. Motion (`motion`) is MIT.

## Lenis integration (official pattern)

```js
const lenis = new Lenis({
  duration: 1.1,          // or lerp: 0.1 — use one, not both
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
  syncTouch: false,       // keep native touch scrolling on mobile
  anchors: { offset: -80 }, // optional: header offset for #anchors
});
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
```
- Do NOT call `requestAnimationFrame` for Lenis separately; the GSAP ticker drives it so both share one frame.
- `autoRaf: true` is an option in Lenis 1.1+ if you are not using GSAP; with GSAP keep the ticker pattern.
- Stop/start for modals or menus: `lenis.stop(); lenis.start();` Add `html.lenis, html.lenis body { height: auto; } .lenis.lenis-smooth { scroll-behavior: auto !important; }` (Lenis ships `lenis.css` with these rules).
- Avoid CSS `scroll-behavior: smooth` together with Lenis.
- Position fixed elements unaffected; `position: sticky` works because window scroll stays real.
- Cleanup: `gsap.ticker.remove(...)`, `lenis.destroy()`, `ScrollTrigger.killAll()` on unmount (in React `useGSAP(() => {...}, { scope })` auto-reverts tweens, but still destroy Lenis in the cleanup it returns).
- Reduced motion: don't instantiate Lenis at all (`matchMedia('(prefers-reduced-motion: reduce)')`), let native scroll run.

## ScrollTrigger patterns

### Triggers & basics
```js
ScrollTrigger.create({
  trigger: '.section',
  start: 'top 80%',   // trigger's top hits 80% down the viewport
  end: 'bottom 20%',  // or '+=500' for a distance, or 'bottom top'
  markers: false,     // true while developing
  toggleClass: { targets: '.nav', className: 'is-visible' },
  onEnter: () => {}, onLeave: () => {}, onEnterBack: () => {}, onLeaveBack: () => {},
});
```
- `start`/`end` syntax: `"top top"`, `"center center"`, `"bottom 75%"`, `"top+=100 bottom"`, `"+=300"`.
- Timeline linked to scroll: `scrollTrigger: { trigger, start, end, scrub: true | 0.5 | 1, pin: true, snap, toggleActions: 'play none none reverse' }`.
- `once: true` for reveal-once triggers (saves work).
- `invalidateOnRefresh: true` + function-based values (`x: () => -distance()`) so resize recalculates.
- Refresh ordering: `ScrollTrigger.refresh()` after images and `await document.fonts.ready`. `ScrollTrigger.sort()` if creating out of document order. `ScrollTrigger.config({ ignoreMobileResize: true })` avoids jumps from mobile browser chrome.
- Debug: `ScrollTrigger.getAll().forEach(t => console.log(t.trigger, t.start, t.end))` or `markers: true`. Common bug: pinned element inside an ancestor with `overflow: hidden` or `transform` — use `overflow-x: clip` on wrappers, no transforms on ancestors of pinned elements.
- SPA cleanup: `useGSAP(() => { ... }, { scope: rootRef })` or `ctx = gsap.context(() => {...}, root); return () => ctx.revert();` plus `ScrollTrigger.getAll().forEach(t => t.kill())` if not using context.

### Responsive with matchMedia
```js
const mm = gsap.matchMedia();
mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=150%', scrub: 1, pin: true } });
  tl.to('.hero-title', { scale: 1.15, yPercent: -10 }).to('.hero-img', { clipPath: 'inset(0% 0% 0% 0%)' }, 0);
  return () => { /* custom cleanup; GSAP auto-reverts tweens/triggers created here */ };
});
mm.add('(max-width: 767px), (prefers-reduced-motion: reduce)', () => {
  gsap.set('.hero-img', { clipPath: 'inset(0% 0% 0% 0%)' });
});
// Later: mm.revert()
```

### Signature timelines

**Hero scale-down on scroll**
```js
gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=120%', scrub: 1, pin: true } })
  .to('.hero-title', { scale: 0.85, opacity: 0.2, yPercent: -20, ease: 'none' })
  .to('.hero-media', { scale: 1.08, ease: 'none' }, 0)
  .to('.next-section', { yPercent: -30, ease: 'none' }, 0);
```

**Sticky split scrollytelling**
```js
gsap.utils.toArray('.story-step').forEach((step, i) => {
  ScrollTrigger.create({
    trigger: step, start: 'top center', end: 'bottom center',
    onToggle: (self) => {
      if (self.isActive) {
        document.querySelectorAll('.story-visual').forEach((v, j) => v.classList.toggle('is-active', j === i));
      }
    },
  });
});
```
Use CSS opacity/scale transitions on `.story-visual`; left column `.story-steps` scrolls naturally, right column `.story-visual` is `position: sticky; top: 0; height: 100svh`.

**Horizontal pin (accessible fallback)**
```html
<section class="h-section">
  <div class="h-track">
    <article class="h-panel">…</article> ×4
  </div>
</section>
```
```css
.h-section { overflow: clip; }
@media (max-width: 767px), (prefers-reduced-motion: reduce) {
  .h-track { overflow-x: auto; scroll-snap-type: x mandatory; display: flex; }
  .h-panel { scroll-snap-align: center; flex: 0 0 86vw; }
}
```
```js
mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
  const track = document.querySelector('.h-track');
  const getDistance = () => track.scrollWidth - window.innerWidth;
  gsap.to(track, {
    x: () => -getDistance(), ease: 'none',
    scrollTrigger: { trigger: '.h-section', start: 'top top', end: () => '+=' + getDistance(), scrub: 1, pin: true, invalidateOnRefresh: true },
  });
});
```

**Image sequence / "fake video" scroll**
```js
const frameCount = 90;
const frames = Array.from({ length: frameCount }, (_, i) => `frames/frame-${String(i + 1).padStart(3, '0')}.webp`);
// Preload: Promise.all(frames.map(src => { const img = new Image(); img.src = src; return img.decode().catch(() => {}); }))
const canvas = document.querySelector('#seq');
const ctx = canvas.getContext('2d');
const state = { frame: 0 };
ScrollTrigger.create({
  trigger: '.seq', start: 'top top', end: '+=300%', pin: true, scrub: 0.5,
  onUpdate: (self) => { state.frame = Math.round(self.progress * (frameCount - 1)); render(); },
});
```
- Use `self.progress` directly for max determinism. Size canvas by DPR capped at 2; call `canvas.width = img.naturalWidth` once when the first frame loads. Use `<video muted playsinline preload="auto">` + `video.currentTime` if a real video is available (seek-friendly all-intra encoding).
- Show a static poster while loading; skip sequence on reduced motion / slow connections (reuse the poster).

**Sticky stacked cards**
```css
.stack { display: grid; gap: 24px; }
.stack-card { position: sticky; top: clamp(16px, 12vh, 120px); }
```
```js
const cards = gsap.utils.toArray('.stack-card');
cards.forEach((card, i) => {
  if (i === cards.length - 1) return;
  gsap.to(card, {
    scale: 0.94, yPercent: -4, filter: 'brightness(0.65)', ease: 'none',
    scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top top', scrub: true },
  });
});
```

**Scroll direction header**
```js
ScrollTrigger.create({
  start: 'top -80',
  end: 'max',
  onUpdate: (self) => {
    const header = document.querySelector('.site-header');
    header.classList.toggle('is-hidden', self.direction === 1);
    header.classList.toggle('is-pinned', self.scroll() > 80);
  },
});
```

## Native CSS scroll-driven animations

```css
html { scroll-timeline-name: --page; scroll-timeline-axis: block; } /* or scroll(root block) in animation-timeline */

.hero-fade {
  animation: hero-fade linear both;
  animation-timeline: view();
  animation-range: exit 0% exit 100%; /* fades as hero leaves viewport */
}
@keyframes hero-fade { to { opacity: 0; transform: translateY(-40px) scale(0.96); } }

.gallery-item {
  animation: grow linear both;
  animation-timeline: view(inline);
  animation-range: entry 0% cover 40%;
}
@keyframes grow { from { scale: 0.8; opacity: 0.4; } to { scale: 1; opacity: 1; } }

/* Named timeline from an element */
.reading-progress {
  animation: progress linear both;
  animation-timeline: scroll(root block);
  transform-origin: left;
  position: fixed; top: 0; left: 0; height: 3px; width: 100%;
  background: var(--accent);
}
@keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
```
- Range keywords: `cover` (whole crossing incl. offscreen), `contain` (fully inside scrollport), `entry`, `exit`; ranges are `<start> <end>` with `%` or lengths, e.g. `entry 20% contain 50%`.
- `animation-timeline: scroll(nearest block)`, `scroll(root x)`, or custom `scroll-timeline: --name block` on the scroller with `animation-timeline: --name`.
- Feature query:
  ```css
  @supports (animation-timeline: view()) { ... }
  ```
- CSS timelines cannot pin elements, cannot be scrubbed/smoothed with JS, and ignore animations when reduced motion is requested (wrap in media query).
- Great for: reading progress, simple reveals, header shrink/fade, parallax-ish image drift (use small `translate`), dialog/backdrop effects. For pinning, complex choreography or Lenis smooth scroll, use GSAP.
- Fallback pattern: default state is final/visible; inside `@supports (animation-timeline: view())` + `@media (prefers-reduced-motion: no-preference)` add the animation. Never default to `opacity: 0`.

## Other libraries (when GSAP is overkill or unwanted)

| Library | Use |
|---|---|
| **Motion** (`motion`, `motion/react`) | `whileInView`, `useScroll`, `useTransform`, `useSpring`; small React/DOM scroll effects; supports scroll-triggered and scroll-linked; `animateView()` for View Transitions |
| **Lenis** | Smooth scroll only (pairs with any animation lib; `lenis.on('scroll', ...)` without GSAP via `autoRaf`) |
| **Locomotive Scroll v5** | Lenis-based smooth scroll + its own scroll triggers (not needed with GSAP) |
| **AOS / ScrollReveal** | Simple once-only reveals; fine for content sites, no scrub/pin |
| **Rellax / lax.js** | Lightweight parallax only; no pin |
| **Splitting.js / SplitType** | Split text into chars/words/lines (SplitText is free in GSAP 3.13+) |
| **Swiper / Embla / Keen** | Touch sliders & carousels with progress callbacks |
| **Lottie / Rive** | Vector/state-machine animations, can be scrubbed via scroll progress; good for product explainers |

## Debug checklist

- [ ] `ScrollTrigger.refresh()` after fonts/images; function-based `end`/`x` for pinned horizontal.
- [ ] No `overflow: hidden` or `transform` on ancestors of pinned elements (use `overflow-x: clip`).
- [ ] Pinned sections have explicit height or `end` distance; following content isn't overlapped (`pinSpacing: true` default).
- [ ] No layout shift from ScrollTrigger markers left on.
- [ ] Cleanup on route change; Lenis destroyed; ticker callback removed.
- [ ] Reduced motion path shows final content and never pins or smooth-scrolls.
- [ ] Test at 360px, 768px, 1440px, with keyboard PageDown and a trackpad fast flick.

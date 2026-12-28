---
name: Scroll Motion & Animation Scroll
description: Build scroll-driven motion for websites — "animation scroll", reveal-on-scroll, scroll-linked progress, GSAP ScrollTrigger + Lenis smooth scrolling, pinned scenes, image sequences, horizontal scroll, stacking cards, parallax, SVG line drawing, counters, and native CSS scroll-driven animations (animation-timeline scroll() and view()). Use when a site needs scroll animations, scroll effects, scrollytelling, smooth scroll, pinning, scrub, parallax, or when the user mentions GSAP, ScrollTrigger, Lenis, Locomotive, scroll reveal, or "animation scroll".
triggers: [scroll animation, scroll effect, animation scroll, gsap, scrolltrigger, lenis, parallax, scroll reveal, smooth scroll, scrollytelling, pinned scroll, scroll-driven]
license: MIT
metadata:
  tags: [frontend, motion, scroll, gsap, lenis, css]
---

# Scroll Motion ("Animation Scroll")

Scroll motion turns vertical scroll position into story, progress or emphasis. **Motion must have a job** — reveal hierarchy, explain a process, or show product change. Three to five intentional moments per landing page beats twenty scattered effects.

## 1. Pick the right technique

| Need | Use | Notes |
|---|---|---|
| Simple fade/slide-in when a section enters | `IntersectionObserver` + CSS transition, or GSAP `ScrollTrigger.batch` | Cheapest; works everywhere; watch once per element |
| Pure CSS, no JS | `animation-timeline: view()` / `scroll()` | Chrome/Edge/Safari 26+/Firefox 159+; progressive enhancement, never the only way content is visible |
| Scroll progress bars, parallax, sticky story, pin, scrub, snap scenes | GSAP ScrollTrigger | Industry standard, 100% free incl. all plugins (standard license); `scrub: true` links animation to scroll |
| Smooth/inertial scrolling (Lenis / Locomotive) | Lenis + GSAP ticker + ScrollTrigger.update | Skip on touch/reduced-motion or keep native touch |
| Tiny React scroll effects | Motion (`motion/react`): `useScroll`, `useTransform`, `whileInView` | Less powerful pinning; great for parallax and reveals |
| One-off horizontal gallery with CSS | `scroll-snap-type: x mandatory` + `overflow-x: auto` | Native, accessible, mobile-friendly; no library |

Load GSAP only when needed; it is ~50KB gzipped with ScrollTrigger. For a single reveal, use CSS + IntersectionObserver instead.

## 2. The canonical GSAP + Lenis setup

```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>
```

```js
// Runs after DOM is ready (type="module" or defer).
gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis;
if (!reduce && !matchMedia('(pointer: coarse)').matches) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
```

If using the npm package: `import Lenis from 'lenis'` (v1; `@studio-freight/lenis` is the old name) and `import 'lenis/dist/lenis.css'`. For anchor links call `lenis.scrollTo(target, { offset: -80 })`; for ScrollTrigger pinning with Lenis everything works because Lenis scrolls the real window (do not wrap the page in a fake scroll container unless you know why). Clean up in SPAs: `lenis.destroy()`.

More setup details, React/Vue patterns and debugging: [`references/gsap-lenis.md`](references/gsap-lenis.md).

## 3. The effects menu

### Reveal on scroll (batch)
```js
gsap.set('.reveal', { y: 28, autoAlpha: 0 }); // JS-only hidden state: content visible without JS
ScrollTrigger.batch('.reveal', {
  start: 'top 88%',
  once: true,
  onEnter: (batch) => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08, ease: 'power3.out', overwrite: true }),
});
```
For long lists call `ScrollTrigger.refresh()` after images load or dynamic content; use `ScrollTrigger.config({ ignoreMobileResize: true })` if mobile URL-bar resizes cause jumps.

### Scrub (scroll-linked) sequence
```js
gsap.timeline({
  scrollTrigger: { trigger: '.process', start: 'top top', end: '+=250%', scrub: 1, pin: true, anticipatePin: 1 },
})
  .from('.step-1', { autoAlpha: 0, y: 30 })
  .from('.step-2', { autoAlpha: 0, y: 30 })
  .to('.progress-fill', { scaleX: 1, ease: 'none' }, 0);
```
`scrub: true` locks animation to scrollbar; `scrub: 0.5–1` adds catch-up smoothing. Do not combine slow scrub smoothing with a long Lenis lerp — it feels laggy.

### Text mask reveal
Wrap each line in `<span class="line"><span class="line-inner">…</span></span>` with `overflow: hidden` on `.line`; animate `.line-inner` from `yPercent: 105` with stagger. For per-character effects use SplitText (now free in GSAP 3.13+) or a tiny splitter, and re-split on resize.

### Sticky stacking cards
CSS handles the pinning (`position: sticky; top: 0; height: 100svh` on each panel inside a tall parent), JS only scales/fades the outgoing card:
```js
const cards = gsap.utils.toArray('.stack-card');
cards.forEach((card, i) => {
  if (i === cards.length - 1) return;
  gsap.to(card, {
    scale: 0.92, filter: 'brightness(0.7)', ease: 'none',
    scrollTrigger: { trigger: card, start: 'top top', endTrigger: cards[i + 1], end: 'top top', scrub: true },
  });
});
```

### Horizontal scroll section
```js
const track = document.querySelector('.h-track');
const distance = () => track.scrollWidth - innerWidth;
gsap.to(track, {
  x: () => -distance(), ease: 'none',
  scrollTrigger: { trigger: '.h-section', start: 'top top', end: () => '+=' + distance(), scrub: 1, pin: true, invalidateOnRefresh: true },
});
```
Always provide a vertical fallback for mobile/reduced motion (`overflow-x: auto; scroll-snap-type: x mandatory` on the track) and make sure tabbing through links scrolls the active item into view.

### Image sequence (scrollytelling "video")
Preload frames as WebP/AVIF at a modest size (e.g. 1280w, ~60–120 frames) or use a short muted `<video>` scrubbed via `currentTime` on scroll. Draw frames on a `<canvas>` inside a pinned section and map progress → frame index:
```js
const obj = { frame: 0 };
gsap.to(obj, {
  frame: frames.length - 1, snap: 'frame', ease: 'none',
  scrollTrigger: { trigger: '.seq', start: 'top top', end: '+=300%', scrub: 0.5, pin: true },
  onUpdate: () => draw(frames[Math.round(obj.frame)]),
});
```
Preload in order and show a poster frame; pause decoding when offscreen.

### Parallax
```js
gsap.utils.toArray('[data-speed]').forEach((el) => {
  const speed = parseFloat(el.dataset.speed) || 0.2;
  gsap.to(el, {
    yPercent: -speed * 100, ease: 'none',
    scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true },
  });
});
```
Keep speed differences subtle (0.1–0.35) and cap movement so sections don't tear apart. Use `will-change: transform` only during the effect if needed.

### Pinned product/feature tour
Pin a visual column while text steps scroll beside it. Swap the visual with a timeline or `onEnter`/`onLeaveBack` callbacks, and set `end: '+=300%'` (or the text column height) so the pin length matches the narrative. Refresh ScrollTrigger after fonts load.

### SVG line draw & counters
- Line draw: `stroke-dasharray: var(--len); stroke-dashoffset: var(--len)` → animate to 0 with `scrub` or `once: true`. Use `pathLength="1"` on the SVG path so dash values are simple (`1` → `0`).
- Counters: animate an object `{ v: 0 }` and write `Math.round(v)` with `toLocaleString()`; respect reduced motion by showing the final value immediately.
- Number odometer / rolling digits: column of digits translated by `yPercent`; simpler and more legible than hand-rolled tickers.

### Scroll progress bar
```js
gsap.to('.progress', { scaleX: 1, ease: 'none', transformOrigin: 'left center',
  scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
```

## 4. Native CSS scroll-driven animations (no JS)

Now supported across all engines (Chrome 115+, Safari 26+, Firefox 159+ enabled by default Oct 2026). Use as progressive enhancement behind `@supports`:

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .reveal {
      animation: reveal linear both;
      animation-timeline: view();
      animation-range: entry 10% cover 35%;
    }
    @keyframes reveal { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }

    .progress {
      animation: progress linear both;
      animation-timeline: scroll(root block); /* scroll progress of the page */
      transform-origin: left;
    }
    @keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  }
}
```
Key facts: `scroll()` tracks a scroll container (root = page); `view()` tracks an element crossing its scrollport. `animation-range` uses timeline ranges (`entry`, `contain`, `exit`, `cover`) with percentages. CSS scroll-driven animations run on the compositor and cannot use `scrub` smoothing; if you need pinning, see `references/css-scroll-driven.md`.

## 5. Accessibility & performance rules

- **Never hide content in CSS pending JS.** Start visible; if JS isn't running, nothing is hidden. `prefers-reduced-motion: reduce` → show final states immediately, disable Lenis, pins, parallax, marquees and long scrubs (either `gsap.matchMedia()` conditions or a guard around setup).
- Use `gsap.matchMedia()` so setup is conditional and auto-reverted:
  ```js
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference) and (min-width: 768px)', () => { /* desktop enhanced timeline */ });
  ```
- Pin only sections where content is short enough not to trap scroll; don't pin on mobile unless tested (viewport resize from URL bar can glitch). Keep total pin distance reasonable (2–4 viewports).
- Use `ScrollTrigger.refresh()` after images/fonts (`document.fonts.ready`) and when accordions/tabs change layout. Call `ScrollTrigger.killAll()`/`mm.revert()` on SPA unmount.
- Animate `transform`, `opacity`, `clip-path`; avoid scroll-scrubbing layout properties (`top`, `height`, `width`, `margin`). For image sequences, draw to canvas rather than swapping `<img src>`.
- `100svh`/`100dvh` over `100vh` for full-screen panels on mobile.
- Test at scroll speed: fast flicks and back-scroll (`scrub` should be reversible), keyboard End/Home, reduced motion, and with JS disabled.
- Scroll-jacking is a smell: keep native scroll, don't hijack wheel/touch, don't lock scroll for long intros, don't reset scroll position on navigation. Lenis smooths wheel only and keeps scrollbar behavior.

## 6. Scroll effect catalog (names to build/look up)

- **Reveal / fade-up / clip-reveal / mask-reveal / image-scale-in** — entry micro-effects.
- **Scroll-linked (scrub)**: progress bar, parallax layers, zoom-in hero, rotating 3D object, gradient shift, color/theme shift per section, SVG line draw, morphing blobs, text highlighting as you read.
- **Pinned scrollytelling**: horizontal scroll, stacking/pinned cards, hero expand→shrink, product exploded view (`explode-effects`), image sequence / "fake video", sticky split-screen (text left, changing visual right), before/after wipe, step-through diagram.
- **Galleries**: horizontal slider (GSAP or CSS snap), draggable scroll (Embla) with scroll-linked progress, thumbnail-to-hero transition (Flip or View Transitions), infinite marquee strip.
- **Text**: line mask reveal, word highlight, kinetic scroll typography, typing line by line.
- **Page**: scroll progress indicator, back-to-top with scroll direction, header hide-on-scroll-down/show-on-up, chapter nav highlight.

## Related skills

- `explode-effects` — pinned exploded-view teardown, text explosion, tiles, particles, GLTF shatter.
- `site-interactions` — cursor, hover, text scramble, page transitions, preloaders.
- `webgl-3d` — scroll-linked Three.js/R3F scenes and image distortion.
- `frontend-design` — overall direction and performance budget.

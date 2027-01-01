---
name: horizontal-pan
description: "Horizontal scroll sections — a wide track inside a sticky 100vh viewport translating on vertical scroll (vanilla + ScrollTrigger variant). Use when a section should pan sideways on scroll: timelines, galleries, step sequences, feature tours."
triggers: [horizontal scroll, horizontal pan, sideways scroll, horizontal section, track, pan, horizontal gallery, scroll x, lateral scroll]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# horizontal-pan

> One-line truth: the user still scrolls vertically — the page translates the track sideways; you are borrowing vertical scroll to pay for horizontal travel.

## When to use it
- Ordered sequences that benefit from a lateral axis: timelines, process steps, lookbooks
- Galleries where 3–6 panels should be seen as one continuous strip
- Product tours where each panel is a scene, not a section

## When NOT to (and what to use instead)
- More than ~7 panels → vertical sections (`scrollytelling`); horizontal travel beyond that fatigues
- Text-dense content → `editorial-mag` (horizontal body copy is unreadable)
- Whole-page horizontal layout → never; constrain the effect to one section
- Content that must be reachable without scroll-jacking on touch → use the scroll-snap fallback (below) as the primary, not the afterthought

## The exact recipe (ordered)
1. **Wrap the section** in a tall container (`height: 300svh`) that provides the vertical scroll room.
2. **Sticky viewport** inside it: `position: sticky; top: 0; height: 100svh; overflow: hidden`.
3. **Wide track** (`width: max-content; display: flex`) translated on scroll progress: `translateX(-(trackWidth − vw) * progress)`.
4. **Compute progress from the wrapper's bounding rect** in a rAF-throttled scroll/resize handler — or let CSS scroll-snap do it (fallback).
5. **Panels sized in viewport units** (`width: 100svw` or `80svw`) so travel distance is predictable.
6. **Wheel behavior**: do NOT call preventDefault; vertical wheel still scrolls the page, the track follows. Touch: sticky + overflow hidden works, but ship scroll-snap fallback for coarse pointers.
7. **Keyboard**: the fallback (`overflow-x: auto` + scroll-snap) is the accessible baseline — Tab/arrows work natively.
8. **Reduced motion**: render the snap fallback; never scrub transforms.

## Tokens (copy-paste)
```css
:root {
  --hpan-panel-w: 88svw;        /* panel width; 100svw = full-bleed */
  --hpan-gap: 2vw;
  --hpan-track-pad: 6vw;
  --hpan-wrapper-h: 300svh;     /* scroll room; ≈ panels × 100svh is too much — tune */
  --hpan-ease: cubic-bezier(.22, 1, .36, 1);
  --panel-bg: #101418;
  --panel-ink: #f2efe8;
}
```

## Minimal working pattern (copy-paste)
Sticky-horizontal, vanilla JS:
```html
<section class="hpan-wrapper" aria-label="Process timeline">
  <div class="hpan-sticky">
    <div class="hpan-track">
      <article class="hpan-panel"><span class="step">01</span><h2>Survey</h2><p>Walk the whole site before drawing a single line.</p></article>
      <article class="hpan-panel"><span class="step">02</span><h2>Stake</h2><p>Pin the load paths first; everything else defers to them.</p></article>
      <article class="hpan-panel"><span class="step">03</span><h2>Raise</h2><p>Frame before skin — structure is the design.</p></article>
      <article class="hpan-panel"><span class="step">04</span><h2>Prove</h2><p>Load-test every joint before handover. No exceptions.</p></article>
    </div>
  </div>
</section>
<style>
.hpan-wrapper { height: var(--hpan-wrapper-h); background: var(--panel-bg); }
.hpan-sticky { position: sticky; top: 0; height: 100svh; overflow: hidden; display: flex; align-items: center; }
.hpan-track { display: flex; gap: var(--hpan-gap); padding: 0 var(--hpan-track-pad); width: max-content; will-change: transform; }
.hpan-panel { width: var(--hpan-panel-w); flex: 0 0 auto; color: var(--panel-ink); border: 1px solid rgba(242,239,232,.25); border-radius: 12px; padding: clamp(1.5rem, 4vw, 3.5rem); }
.hpan-panel h2 { font-size: clamp(2.2rem, 6vw, 4rem); margin: .2em 0; font-family: Georgia, serif; }
.hpan-panel .step { font: 700 .8rem system-ui, sans-serif; letter-spacing: .2em; color: #e8b04b; }
@media (prefers-reduced-motion: reduce) {
  .hpan-wrapper { height: auto; }
  .hpan-sticky { position: static; overflow-x: auto; scroll-snap-type: x mandatory; }
  .hpan-panel { scroll-snap-align: start; }
  .hpan-track { transform: none !important; will-change: auto; }
}
</style>
<script>
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wrapper = document.querySelector('.hpan-wrapper');
  const track = document.querySelector('.hpan-track');
  let raf = 0;
  const update = () => {
    raf = 0;
    if (reduce.matches) return;
    const rect = wrapper.getBoundingClientRect();
    const travel = track.scrollWidth - wrapper.clientWidth;
    const range = wrapper.offsetHeight - window.innerHeight;
    const progress = Math.min(1, Math.max(0, -rect.top / range));
    track.style.transform = `translateX(${-travel * progress}px)`;
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
})();
</script>
```

## Accessible / touch fallback (scroll-snap) — make this the base layer if unsure
```html
<div class="hpan-snap" role="region" aria-label="Process timeline" tabindex="0">
  <article class="hpan-panel">…</article><article class="hpan-panel">…</article><article class="hpan-panel">…</article>
</div>
<style>
.hpan-snap { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory;
  padding: 1rem; scrollbar-width: thin; }
.hpan-snap .hpan-panel { scroll-snap-align: start; min-width: 80svw; }
.hpan-snap:focus-visible { outline: 3px solid #e8b04b; outline-offset: 2px; }
</style>
```

## Optional: GSAP ScrollTrigger variant (only if you already ship GSAP)
```js
// OPTIONAL — gsap + ScrollTrigger. Replaces the wrapper/sticky math above.
gsap.to('.hpan-track', { x: () => -(track.scrollWidth - innerWidth), ease: 'none',
  scrollTrigger: { trigger: '.hpan-wrapper', start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true } });
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| panels | 3–7 | beyond that, go vertical |
| panel width | 80–100svw | 88svw shows the next panel = affordance |
| wrapper height | 200–400svh | ≈ (travel px / viewport height) feels right |
| gap | 1–4vw | must not eat click targets |
| translate | 0 → −(track − vw) | never over-travel past last panel |
| rAF throttle | 1 per frame | passive listeners only |
| snap fallback | always shipped | coarse pointers + reduced-motion |

## Common mistakes (✕ hard rules)
- ✕ `overflow-x: hidden` on body as the "fix" — it clips focus outlines and breaks sticky; contain overflow inside the section
- ✕ `preventDefault()` on wheel/touchmove to force the pan — traps the user; let native scroll drive progress
- ✕ No scroll-snap fallback for touch/keyboard/reduced-motion users
- ✕ Panels narrower than ~60svw — reads as a broken carousel, not a pan
- ✕ Animating layout properties (left/width) instead of `transform` — jank on every frame
- ✕ Forgetting `invalidateOnRefresh` / resize recalculation — track over-travels after viewport resize
- ✕ Horizontal body copy longer than ~2 short lines per panel

## Definition of done
- [ ] Vertical wheel and touch scroll move the track; no scroll-jacking anywhere
- [ ] Scroll-snap fallback present and keyboard-usable (Tab + arrows, visible focus)
- [ ] `prefers-reduced-motion` renders the snap layout, zero transforms
- [ ] No horizontal overflow on `html`/`body` at any viewport width
- [ ] Resize recalculates travel; last panel never over/under-shoots
- [ ] Text on panels ≥ 4.5:1; panels reachable in DOM order

## Related paradigms
- `scrollytelling` — vertical sibling; same scrub machinery, pick one axis
- `split-screen-offset` — pinned pane without the lateral travel
- `scroll-motion` — reveal machinery; combine sparingly inside panels
- `editorial-mag` — where the words matter more than the pan

# Interaction recipes

Assumes optional GSAP (`gsap` + `ScrollTrigger`); CSS-only recipes work anywhere.

## 1. Cursor system

```html
<div class="cursor" aria-hidden="true">
  <div class="cursor__dot"></div>
  <div class="cursor__ring"><span class="cursor__label"></span></div>
</div>
```
```css
.cursor { position: fixed; inset: 0; pointer-events: none; z-index: 9999; display: none; }
@media (hover: hover) and (pointer: fine) {
  html.has-cursor .cursor { display: block; }
  html.has-cursor, html.has-cursor * { cursor: none !important; } /* only if your cursor is always visible */
}
.cursor__dot, .cursor__ring { position: absolute; top: 0; left: 0; border-radius: 50%; transform: translate(-50%, -50%); will-change: transform; }
.cursor__dot { width: 8px; height: 8px; background: var(--text); }
.cursor__ring { width: 40px; height: 40px; border: 1.5px solid var(--text); display: grid; place-items: center; transition: width .25s, height .25s, background-color .25s, border-color .25s; }
.cursor__ring[data-hover="true"] { width: 64px; height: 64px; background: color-mix(in oklch, var(--accent) 85%, transparent); border-color: transparent; }
.cursor__ring[data-label]:not([data-label=""]) { width: 84px; height: 84px; background: var(--text); border-color: transparent; }
.cursor__label { font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--bg); opacity: 0; }
.cursor__ring[data-label]:not([data-label=""]) .cursor__label { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .cursor { display: none !important; } html.has-cursor, html.has-cursor * { cursor: auto !important; } }
```
```js
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) return;
  document.documentElement.classList.add('has-cursor');
  const dot = document.querySelector('.cursor__dot');
  const ring = document.querySelector('.cursor__ring');
  const label = ring.querySelector('.cursor__label');
  // Center offset: use gsap.set xPercent/yPercent -50, then quickTo x/y
  gsap.set([dot, ring], { xPercent: -50, yPercent: -50 });
  const dx = gsap.quickTo(dot, 'x', { duration: 0.1, ease: 'power3' });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.1, ease: 'power3' });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
  addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor], a, button, summary, [role="button"]');
    ring.dataset.hover = t ? 'true' : 'false';
    const text = t?.dataset.cursor || '';
    ring.dataset.label = text; label.textContent = text;
  });
  document.addEventListener('pointerleave', () => { gsap.to([dot, ring], { autoAlpha: 0, duration: 0.2 }); });
  document.addEventListener('pointerenter', () => { gsap.to([dot, ring], { autoAlpha: 1, duration: 0.2 }); });
})();
```
- `data-cursor="View"` / `"Drag"` / `"Play"` on cards shows an expanded label cursor.
- **Accessibility**: never set `cursor: none` globally unless the custom indicator is guaranteed visible on every frame (including before JS runs/if it errors). Safer: keep the native cursor and make the ring a decorative follower offset by a few px, or only hide native cursor when `html.has-cursor` is added by JS and remove on `visibilitychange`/blur. Keyboard users don't see the cursor; focus styles still matter.
- Hide when leaving the window. On touch devices the whole block is skipped.

## 2. Magnetic elements

```js
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.3;
    const inner = el.querySelector('[data-magnetic-inner]') || el;
    const x = gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    const y = gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    const r = { left: 0, top: 0, width: 0, height: 0 };
    el.addEventListener('pointerenter', () => { Object.assign(r, el.getBoundingClientRect()); });
    el.addEventListener('pointermove', (e) => {
      x((e.clientX - (r.left + r.width / 2)) * strength);
      y((e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => { x(0); y(0); });
  });
}
```
Make the button hit area slightly larger than the moving inner element (so it doesn't "run away"), and keep the displacement modest (8–16px on a 160px button). Add an inner span for the opposite-parallax label if desired.

## 3. Hover image reveal list (editorial)

Structure:
```html
<ul class="work-list">
  <li><a href="/work/aurora" data-reveal-img="/img/aurora.webp"><span class="work-list__idx">01</span> Aurora Festival <span class="work-list__tag">Identity</span></a></li>
  ...
</ul>
<div class="hover-preview" aria-hidden="true"><img alt="" width="480" height="320" /></div>
```
```css
.work-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border); }
.work-list a { display: grid; grid-template-columns: 3rem 1fr auto; align-items: center; gap: 1rem; padding: clamp(1rem, 2vw, 1.75rem) 0; border-bottom: 1px solid var(--border); text-decoration: none; color: inherit; transition: color .3s, padding-left .3s var(--ease-out); }
.work-list a:hover, .work-list a:focus-visible { color: var(--accent); padding-left: 12px; }
.hover-preview { position: fixed; top: 0; left: 0; width: 320px; aspect-ratio: 3/2; pointer-events: none; z-index: 20; overflow: hidden; border-radius: 12px; opacity: 0; visibility: hidden; transform: scale(.94); box-shadow: var(--shadow-lg); }
.hover-preview img { width: 100%; height: 100%; object-fit: cover; }
@media (hover: none), (prefers-reduced-motion: reduce) { .hover-preview { display: none; } }
```
JS: as in SKILL.md, use `quickTo` x/y with `duration: 0.55` and add a slight rotation/lag for delight. Preload images on `requestIdleCallback` or on first pointerenter of the list. Ensure each link has enough visible info without the preview; on touch show inline thumbnails instead.

## 4. Text effects

### 4a. Masked line reveal (headline)
```html
<h2 class="lines"><span class="line"><span class="line__inner">Build faster.</span></span><span class="line"><span class="line__inner">Ship calmer.</span></span></h2>
```
```css
.line { display: block; overflow: hidden; padding-bottom: .08em; margin-bottom: -.08em; }
.line__inner { display: block; transform: translateY(105%); }
```
```js
gsap.to('.lines .line__inner', {
  y: 0, duration: 0.9, ease: 'power4.out', stagger: 0.09,
  scrollTrigger: { trigger: '.lines', start: 'top 85%', once: true },
});
```
The CSS initial hidden state is a problem without JS — apply `transform: translateY(105%)` from JS (`gsap.set`) before animating, or add class `js` on `<html>` in an inline head script.

### 4b. Per-character stagger with SplitText (GSAP 3.13+, free)
```js
gsap.registerPlugin(SplitText, ScrollTrigger);
const split = SplitText.create('.hero-title', { type: 'chars,words,lines', mask: 'lines', autoSplit: true, onSplit(self) {
  return gsap.from(self.chars, { yPercent: 110, rotation: 6, stagger: 0.02, duration: 0.8, ease: 'power4.out' });
} });
```
`autoSplit` + `onSplit` handles resize/fonts. Without the plugin, split text manually (see `explode-effects` recipe 3a) and re-split on resize.

### 4c. Word rotator (no library)
```js
function rotateWords(el, words, interval = 2200) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = words[0]; return; }
  el.style.display = 'inline-grid'; el.style.overflow = 'hidden';
  const span = document.createElement('span'); el.appendChild(span); span.textContent = words[0];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    i = (i + 1) % words.length;
    gsap.timeline()
      .to(span, { yPercent: -110, opacity: 0, duration: 0.35, ease: 'power2.in' })
      .add(() => { span.textContent = words[i]; })
      .fromTo(span, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
  }, interval);
}
```
Add `aria-live="polite"`? Rotating marketing words are usually decorative; label the surrounding sentence instead and mark the rotator `aria-hidden="true"` with a static word for screen readers to avoid constant announcements. Keep container height fixed (`min-height: 1.1em`) to prevent layout shift.

### 4d. Typewriter / decode
- Scramble/decode: see SKILL.md (`scramble`).
- Typewriter: CSS `steps(n)` on a `ch` width, or JS with an interval. Use for terminal aesthetics (#13) only.
- Hover letter wave: `.word:hover span { animation: wave .5s calc(var(--i) * 30ms); }` with inline `--i`.

## 5. Marquees and tickers

### CSS marquee (content strip)
```html
<div class="marquee" data-marquee>
  <div class="marquee__track">Award-winning design ✦ Branding ✦ Web ✦ Motion ✦ </div>
  <div class="marquee__track" aria-hidden="true">Award-winning design ✦ Branding ✦ Web ✦ Motion ✦ </div>
</div>
```
```css
.marquee { display: flex; overflow: hidden; gap: var(--gap, 2.5rem); user-select: none; }
.marquee__track { flex-shrink: 0; display: flex; gap: var(--gap, 2.5rem); min-width: 100%; justify-content: space-around; animation: marquee var(--speed, 30s) linear infinite; }
.marquee:hover .marquee__track { animation-play-state: paused; }
@keyframes marquee { to { transform: translateX(calc(-100% - var(--gap, 2.5rem))); } }
@media (prefers-reduced-motion: reduce) {
  .marquee { overflow-x: auto; }
  .marquee__track { animation: none; }
  .marquee__track[aria-hidden="true"] { display: none; }
}
```
JS speed scaling by content width: `track.style.setProperty('--speed', (track.scrollWidth / 60) + 's')` (60px/s). Scroll-velocity marquee: use ScrollTrigger `onUpdate` with `self.getVelocity()` to skew/speed the ticker and reset with a `quickTo` on a scrubbed tween; keep it subtle. Pause on hover AND when offscreen (`IntersectionObserver` toggles `animation-play-state`).

### Vertical ticker (numbers/logos)
Same pattern with `flex-direction: column` and `translateY`. For a logo strip, keep logos monochrome with opacity 0.6 → 1 on hover.

### Carousel
Prefer Embla Carousel or Swiper over hand-rolled logic: touch/drag, snap, accessibility, loop and breakpoints solved. Style arrows/dots with theme, keep a visible focus ring, add `aria-roledescription="carousel"` and previous/next buttons. For a simple gallery of 3–8 items, CSS scroll-snap (`overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none`) with scroll-padding is lighter.

## 6. Counters, stats, progress
See SKILL.md for `IntersectionObserver` + rAF count-up. For a progress ring:
```html
<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="87 percent"><circle class="ring__track" cx="60" cy="60" r="52"/><circle class="ring__value" cx="60" cy="60" r="52"/><text x="60" y="64" text-anchor="middle">87%</text></svg>
```
```css
.ring circle { fill: none; stroke-width: 10; }
.ring__track { stroke: var(--surface-2); }
.ring__value { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: 327; stroke-dashoffset: 327; transform: rotate(-90deg); transform-origin: center; transition: stroke-dashoffset 1.4s var(--ease-out); }
.ring.is-visible .ring__value { stroke-dashoffset: calc(327 * (1 - var(--value, .87))); }
```
Set `--value` inline; update text via count-up if desired. Make the final value present in the markup for no-JS.

## 7. Sticky / adaptive header

```css
.site-header { position: sticky; top: 0; z-index: 50; transition: transform .35s var(--ease-out), background-color .3s, height .3s; }
.site-header.is-hidden { transform: translateY(-100%); }
.site-header.is-scrolled { background: color-mix(in oklch, var(--bg) 82%, transparent); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border); }
```
Use the ScrollTrigger `onUpdate` direction snippet in `scroll-motion/references/gsap-lenis.md`. Only hide on scroll down after ~120px; show immediately on scroll up; never hide when focus is inside the header or a mobile menu is open. With Lenis, `self.direction` still works because Lenis scrolls the window.

## 8. Page transitions

### A. Multi-page sites — cross-document View Transitions
```css
@view-transition { navigation: auto; }
/* persistent header/footer can be named to morph instead of cross-fading */
.hero-cover { view-transition-name: hero; }
::view-transition-old(hero), ::view-transition-new(hero) { animation-duration: .5s; height: 100%; object-fit: cover; }
::view-transition-old(root) { animation: .3s ease both vt-fade-out; }
::view-transition-new(root) { animation: .35s var(--ease-out) both vt-fade-in; }
@keyframes vt-fade-out { to { opacity: 0; } }
@keyframes vt-fade-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { ::view-transition-old(*), ::view-transition-new(*), ::view-transition-group(*) { animation: none !important; } }
```
Requirements: same-origin cross-document navigation, both pages opt in, modern Chromium/Safari 18+; Firefox support may lag — unsupported browsers do normal navigation. Unique `view-transition-name` per page; don't name the whole scrolling `<main>`; pause your intro animations until `pageswap`/`pagereveal` if they conflict. Debug in DevTools → Animations → slow down.

### B. SPA — `document.startViewTransition`
```js
function navigate(updateDom) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { updateDom(); return; }
  document.startViewTransition(() => {
    flushSync(() => updateDom()); // React: import { flushSync } from 'react-dom'
  });
}
```
Next.js App Router: `experimental: { viewTransition: true }` + `<ViewTransition>` from `react`; React Router: `viewTransition` prop on `<Link>` / `useNavigate`; Motion: `animateView` from `motion/react` for orbit/spring-driven view transitions. If using plain React without router integration, make sure the route state update completes inside the callback (flushSync) so the browser snapshots both states.

### C. Overlay/curtain transition with GSAP (works everywhere)
```js
const overlay = document.querySelector('.page-overlay');
const tl = gsap.timeline({ paused: true })
  .set(overlay, { display: 'grid' })
  .fromTo(overlay, { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: 'expo.inOut' })
  .fromTo('.page-overlay__logo', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3 }, '-=0.2');

async function transitionTo(href, push = true) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { location.href = href; return; }
  await tl.play();
  try {
    const res = await fetch(href, { headers: { 'X-Requested-With': 'fetch' } });
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    document.title = doc.title;
    document.querySelector('main').replaceWith(doc.querySelector('main'));
    if (push) history.pushState({}, '', href);
    // Re-init page scripts, then reveal
    window.scrollTo(0, 0);
    await tl.reverse();
  } catch { location.href = href; } // always fall back to real navigation
}
```
Handle `popstate` (reverse to new URL), link interception filters (skip modifiers, `target`, `download`, external origins, `mailto:`, hash-only), and `prefers-reduced-motion`. Use **Swup** or **Barba.js** for production fetch routing instead of maintaining this yourself. With GSAP + Swup, animate `[data-swup]` containers in/out; with Barba, define `enter`/`leave` hooks returning your timeline and use `once`/`beforeEnter` for per-page init. Keep total ≤ 600ms for regular navigations; first load uses a separate short intro only if there's a real reason.

### D. Shared element (list card → detail hero)
- **View Transitions:** give the thumbnail and detail image the same `view-transition-name` on both views; hide duplicate elements while transitioning (`view-transition-name: none` or conditionally applied); set `object-fit: cover` on `::view-transition-old/new(...)`. Animate `::view-transition-group(hero)` duration/easing.
- **GSAP Flip:** capture `const state = Flip.getState(img)`, render detail view, then `Flip.from(state, { duration: 0.6, ease: 'power3.inOut', absolute: true, nested: true })`. Preload the high-res image before transitioning to avoid a flash.

### E. Preloader / intro
See SKILL.md principles. A robust pattern:
```html
<script>document.documentElement.classList.add('js');</script>
<div class="preloader" aria-hidden="true"><div class="preloader__count">0</div><div class="preloader__bar"></div></div>
```
```css
.preloader { display: none; }
.js .preloader { display: grid; position: fixed; inset: 0; z-index: 100; background: var(--bg); place-items: center; }
```
JS counts up while `Promise.allSettled([document.fonts.ready, heroImage?.decode()])` resolves, then slides the preloader up (`clip-path` or `yPercent: -100`) and sets `display: none`. Add a hard timeout (2.5s) so slow images never trap the page. Only show once per session if the site is heavy; skip entirely on reduced motion.

## 9. Overlays: dialog, drawer, menu

Native dialog:
```html
<dialog class="modal" aria-labelledby="modal-title">
  <h2 id="modal-title">Book a demo</h2>
  <form method="dialog"><button type="submit">Close</button></form>
</dialog>
```
```js
const dialog = document.querySelector('.modal');
const openBtn = document.querySelector('[data-open-modal]');
openBtn.addEventListener('click', () => {
  dialog.showModal();
  gsap.fromTo(dialog, { autoAlpha: 0, y: 20, scale: 0.98 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'power3.out' });
  gsap.fromTo(dialog, { '--backdrop': 0 }, { '--backdrop': 1, duration: 0.3 }, 0); // or animate ::backdrop via CSS
});
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // backdrop click when dialog padding is 0
dialog.addEventListener('close', () => openBtn.focus());
```
`showModal()` traps focus, closes on Escape and makes the rest inert. Style `dialog::backdrop { background: rgb(0 0 0 / .5); backdrop-filter: blur(4px); }`. For exit animation, listen for `cancel`, `preventDefault()`, run GSAP out, then `close()`.

Mobile drawer: `position: fixed; inset: 0 0 0 auto; width: min(88vw, 380px); transform: translateX(100%)`; open class slides in; `inert` on the rest of the page or `aria-modal="true"` + focus trap; lock scroll with `overflow: hidden` on `html` and compensate scrollbar width (`padding-right: var(--sbw)`) to prevent layout shift; return focus to the menu button on close.

Accordion with `<details>`:
```css
details { border-bottom: 1px solid var(--border); }
summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; padding: 1rem 0; font-weight: 600; }
summary::-webkit-details-marker { display: none; }
summary .icon { transition: transform .3s var(--ease-out); }
details[open] summary .icon { transform: rotate(45deg); }
/* optional smooth height in modern browsers */
@supports (interpolate-size: allow-keywords) {
  details::details-content { block-size: 0; overflow: hidden; transition: block-size .35s var(--ease-out), content-visibility .35s allow-discrete; interpolate-size: allow-keywords; }
  details[open]::details-content { block-size: auto; }
}
```
Allow only one open at a time with a `toggle` listener if desired (and don't do it if users may want to compare answers).

## 10. Touch & keyboard equivalents for hover effects

- For every hover-revealed "View / Add / Play" overlay, make the card itself a link/button so tapping does the same thing.
- For tilt/magnetic/spotlight cards on touch: skip JS, keep a static pressed state.
- Use `(hover: hover) and (pointer: fine)` to gate hover-only listeners; attach pointer events only then (no half-broken touch behavior).
- Ensure `:focus-visible` triggers the same information reveal as `:hover` (underline, image preview, overlay controls) without trapping focus.
- Test with keyboard only: Tab through nav → hero CTAs → cards → forms → footer, activate each, ensure visible focus at every step.

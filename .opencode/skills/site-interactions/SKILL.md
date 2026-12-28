---
name: Site Interactions & Micro-Motion
description: Add tactile, high-craft website interactions — custom cursors and magnetic buttons, image trails, hover reveals, text scramble and split-text effects, infinite marquees, animated counters, accordions, modals and drawers, sticky headers, page transitions with the View Transitions API / Motion / Barba / Swup, preloaders and smooth anchor navigation. Use when a site needs interactive polish, hover or click micro-interactions, cursor effects, text animation, page transition, loading screen, or "make it feel alive".
triggers: [micro interaction, cursor effect, hover effect, page transition, preloader, custom cursor, magnetic button, marquee, text animation, hover reveal, modal, drawer]
license: MIT
metadata:
  tags: [frontend, motion, interactions, cursor, transitions, micro-interactions]
---

# Site Interactions & Micro-Motion

Micro-interactions are where a site feels *crafted*: the button that leans toward your cursor, the link that swaps its label, the page that transitions instead of flashing white. Keep them fast (150–500ms), consistent in easing, keyboard-accessible, and disabled or simplified for `prefers-reduced-motion` and touch.

## Interaction stack (pick what the brief needs)

| Layer | Examples | Typical tool |
|---|---|---|
| **Feedback** | button press, link underline, focus ring, toggle, input focus, ripple | CSS transitions |
| **Cursor** | custom dot/ring, blend-mode cursor, magnetic buttons, hover scale, image trail | vanilla JS + GSAP `quickTo` |
| **Hover reveals** | image follows cursor in a list, card tilt, spotlight glow, clip-path wipe | CSS + JS pointer vars |
| **Text** | masked line reveal, per-char stagger, scramble/decode, typing, word rotator, variable-weight hover | GSAP / SplitText / CSS |
| **Looping** | marquee/ticker, logo strip, carousel, subtle float | CSS animation, GSAP, Embla/Swiper |
| **Counters & data** | count-up stats, progress rings, odometers, live numbers | IntersectionObserver + rAF/GSAP |
| **Disclosure** | accordion, tabs, modal/dialog, drawer, dropdown, tooltip | native `<dialog>`/`<details>` + CSS/JS |
| **Navigation** | sticky shrink header, hide on scroll down, mega menu, smooth anchor scroll, progress bar | CSS + ScrollTrigger/Lenis |
| **Page transitions** | cross-document or SPA view transitions, shared-element image morph, curtain/overlay wipe, preloader | View Transitions API, Motion `animateView()`, Swup, Barba, GSAP Flip |
| **Delight** | confetti/particle burst, sound toggle (never autoplay), easter egg | canvas particles (`explode-effects`), Web Audio |

Ready-to-adapt code for each is in [`references/interactions.md`](references/interactions.md).

## Principles

1. **One easing family, one timing scale.** UI feedback 150–250ms `--ease-out`; entrances 400–700ms; overlays 300–450ms. Use the tokens from `frontend-design/references/design-tokens.md`.
2. **Never animate without a reason.** Each interaction should answer "what just happened?" (pressed, loading, moved, succeeded) or add brand character in a controlled hero/list moment.
3. **Hover is an enhancement, not the only path.** Every hover-revealed action needs a visible/focusable equivalent. Guard hover-only JS with `matchMedia('(hover: hover) and (pointer: fine)')`.
4. **Touch & keyboard first-class.** Tap targets ≥ 44px, `:focus-visible` styles, Escape closes overlays, focus moves into dialogs and returns to the trigger, `aria-expanded`/`aria-pressed` kept in sync.
5. **Motion is derived from input speed where possible** (magnetic buttons, cursors, tilt): use `gsap.quickTo` or lerp in rAF; never set React state per pointermove — mutate refs/styles directly.
6. **Content is visible without JS.** Initial hidden states for reveals are set by JS; page transitions must not leave blank pages on failure.
7. **Respect reduced motion.** Replace movement with fades or nothing; keep state changes instant. `prefers-reduced-motion: reduce` disables custom cursor, marquees, parallax, tilt, scramble.

## Signature patterns (quick reference)

### Custom cursor + magnetic button
```js
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (fine && !reduce) {
  const dot = document.querySelector('.cursor-dot');
  const ring = document.querySelector('.cursor-ring');
  const dx = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' });
  const dy = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => {
    dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    ring.dataset.hover = e.target.closest('a, button, [data-cursor]') ? 'true' : 'false';
  });
  // Magnetic: button children pull toward cursor, spring back on leave
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = Number(el.dataset.magnetic) || 0.35;
    const mx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' });
    const my = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      mx((e.clientX - (r.left + r.width / 2)) * strength);
      my((e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => { mx(0); my(0); });
  });
}
```
Keep the **native cursor visible** unless you provide a visible custom indicator that tracks it; hide native cursor only on `html.has-custom-cursor` and restore on `pointer: coarse` / keyboard-only (focus-visible input). Cursor markup: `pointer-events: none; position: fixed; top: 0; left: 0; z-index: 9999; will-change: transform;`. Use `mix-blend-mode: difference` carefully (it disappears on mid-gray), and hide when pointer leaves window. More: `references/interactions.md#1-cursor-system`.

### Infinite marquee (CSS)
```css
.marquee { overflow: hidden; display: flex; gap: var(--gap, 2rem); }
.marquee__track { display: flex; flex-shrink: 0; gap: var(--gap, 2rem); min-width: 100%; animation: marquee 28s linear infinite; }
.marquee:hover .marquee__track, .marquee:focus-within .marquee__track { animation-play-state: paused; }
@keyframes marquee { to { transform: translateX(calc(-100% - var(--gap, 2rem))); } }
@media (prefers-reduced-motion: reduce) { .marquee__track { animation: none; overflow-x: auto; } }
```
Duplicate the content once (two identical `.marquee__track` children, second `aria-hidden="true"`) for a seamless loop; reverse direction with `animation-direction: reverse`. Set `gap` identically on both so the loop doesn't jump. Pause on hover/focus and respect reduced motion. For scroll-velocity-coupled marquees, drive `xPercent` with ScrollTrigger (`scrub`) — see `scroll-motion` and `references/interactions.md#5-marquees-and-tickers`.

### Text scramble / decode
```js
function scramble(el, text, { duration = 600, chars = '!<>-_\\/[]{}—=+*^?#________' } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; return; }
  const from = el.textContent; const len = Math.max(from.length, text.length);
  const queue = Array.from({ length: len }, (_, i) => ({
    from: from[i] || '', to: text[i] || '', start: Math.floor(Math.random() * duration * 0.4), end: Math.floor(Math.random() * duration * 0.4) + duration * 0.6,
  }));
  const start = performance.now();
  cancelAnimationFrame(el._scr);
  const tick = (now) => {
    const t = now - start; let out = ''; let done = 0;
    for (const q of queue) {
      if (t >= q.end) { out += q.to; done++; }
      else if (t >= q.start) { out += `<span class="scramble__char">${chars[(Math.random() * chars.length) | 0]}</span>`; }
      else out += q.from;
    }
    el.innerHTML = out;
    if (done < len) el._scr = requestAnimationFrame(tick);
  };
  el._scr = requestAnimationFrame(tick);
}
```
Set `aria-label` to the final text and `aria-hidden` or `aria-live="off"` on the animated node so screen readers don't announce gibberish. Trigger on hover/focus or when entering view. Simpler alternatives: word-by-word reveal, letter stagger (`explode-effects` text split), or CSS `steps()` typewriter.

### Count-up numbers
```js
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    io.unobserve(entry.target);
    const el = entry.target;
    const end = Number(el.dataset.count); const dur = Number(el.dataset.duration) || 1400;
    const fmt = new Intl.NumberFormat(el.dataset.locale || undefined, { maximumFractionDigits: Number(el.dataset.decimals) || 0 });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt.format(end); continue; }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur); const e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt.format(end * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}, { threshold: 0.4 });
document.querySelectorAll('[data-count]').forEach((el) => io.observe(el));
```
Put the final number in the HTML (`<span data-count="240" data-suffix="+">240+</span>` pattern) so no-JS/SEO shows the real value; read `data-count` for animation and append suffix outside the animated span.

### Scroll-into-view image reveal list (hover)
Classic editorial/agency pattern: a list of project titles; hovering one shows a floating image that follows the cursor with lag and crossfades.
```js
const items = [...document.querySelectorAll('[data-reveal-img]')];
const float = document.querySelector('.hover-preview');
const floatImg = float.querySelector('img');
const xTo = gsap.quickTo(float, 'x', { duration: 0.55, ease: 'power3' });
const yTo = gsap.quickTo(float, 'y', { duration: 0.55, ease: 'power3' });
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  addEventListener('pointermove', (e) => { xTo(e.clientX + 24); yTo(e.clientY - float.offsetHeight / 2); });
  items.forEach((item) => {
    item.addEventListener('pointerenter', () => {
      floatImg.src = item.dataset.revealImg;
      gsap.to(float, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'power3.out' });
    });
    item.addEventListener('pointerleave', () => gsap.to(float, { autoAlpha: 0, scale: 0.94, duration: 0.25 }));
    item.addEventListener('focus', () => { floatImg.src = item.dataset.revealImg; gsap.to(float, { autoAlpha: 1, scale: 1, duration: 0.2 }); });
    item.addEventListener('blur', () => gsap.to(float, { autoAlpha: 0, scale: 0.94, duration: 0.2 }));
  });
}
```
Preload preview images (`<link rel="prefetch">` or `new Image()`); `pointer-events: none` on the floating preview; hide on touch since hover isn't available. On touch, show thumbnails inline instead.

### Tilt / spotlight cards
```js
document.querySelectorAll('[data-tilt]').forEach((card) => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rx = gsap.quickTo(card, 'rotationX', { duration: 0.5, ease: 'power3' }); // parent needs perspective
  const ry = gsap.quickTo(card, 'rotationY', { duration: 0.5, ease: 'power3' });
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width; const py = (e.clientY - r.top) / r.height;
    ry((px - 0.5) * 12); rx((0.5 - py) * 12);
    card.style.setProperty('--mx', `${px * 100}%`); card.style.setProperty('--my', `${py * 100}%`);
  });
  card.addEventListener('pointerleave', () => { rx(0); ry(0); });
});
```
```css
.tilt-wrap { perspective: 900px; }
[data-tilt] { transform-style: preserve-3d; }
[data-tilt]::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgb(255 255 255 / .22), transparent 60%); opacity: 0; transition: opacity .3s; }
[data-tilt]:hover::after { opacity: 1; }
```
Keep tilt ≤ 10–12°, avoid it on large content cards with text that becomes blurry.

### Buttons that respond
- **Primary button**: slight lift + shadow/translate on hover (`translateY(-2px)`), press down on `:active` (`translateY(1px) scale(0.98)`), CSS only.
- **Aurora/gradient border**: pseudo-element conic gradient rotating via `@property --angle` (or blurred gradient behind); pause on reduced motion.
- **Label swap**: two stacked labels inside `overflow: hidden`; on hover, `transform: translateY(-100%)` both with 300ms `--ease-out`.
- **Arrow nudge**: icon moves 3–4px right on hover; reset on leave.
- **Ripple**: material-style span scaled from click point; remove after animation. Use sparingly.

### Page transitions

**A. Cross-document View Transitions (MPA, Chrome/Edge/Safari 18+, progressive)**
```css
@view-transition { navigation: auto; }
.site-header { view-transition-name: site-header; }
.hero-title { view-transition-name: hero-title; }
::view-transition-old(root) { animation: fade-out .25s ease both; }
::view-transition-new(root) { animation: fade-in .35s ease both; }
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}
@keyframes fade-out { to { opacity: 0; } }
@keyframes fade-in { from { opacity: 0; transform: translateY(8px); } }
```
Browsers without support simply navigate normally. Ensure `view-transition-name` is unique per page and not on a scrolling container (can cause jank); persistent elements (header) shouldn't animate if named identically.

**B. SPA View Transitions (`document.startViewTransition`) + Motion `animateView()`**
```js
// React + Motion (motion/react)
import { animateView } from 'motion/react'; // helper wrapping the View Transitions API
```
In React Router / Next App Router / TanStack Router, wrap route commits in `document.startViewTransition(() => flushSync(() => root.render(...)))`, or rely on framework integrations (`experimental.viewTransition` in Next, `unstable_viewTransition`). Motion's `animateView` gives spring-based enter/exit/shared-element control on top of the API. Feature-detect; fall back to a normal render.

**C. JS overlay/curtain transitions (Swup, Barba.js, GSAP)**
For full control or older browsers: intercept same-origin link clicks, play an overlay wipe (GSAP timeline), fetch the next HTML, replace the container, init scripts, reset scroll, animate out. **Always** push history and handle popstate; skip when meta/ctrl/shift/alt pressed, when target is `_blank`/`download`/hash-only/external, or when JS fails. Swup and Barba are battle-tested; use them rather than rolling your own fetch router. Keep transitions ≤ 600ms total, never block navigation on long intros after the first visit.

**D. Shared-element morph (SPA)**
GSAP Flip (`Flip.getState`, `Flip.from`) for list→detail image morphs; View Transitions `view-transition-name` for the declarative version. Ensure the image has explicit aspect ratio so the morph doesn't jump; preload the detail image before transitioning.

**E. Preloader / page intro**
- Show a short branded loader only on first visit (sessionStorage flag) for heavy sites; fade out when fonts + hero assets are ready (`document.fonts.ready`, hero image decode), with a max timeout (~2.5s) then reveal.
- Drive a counter 0→100 and a curtain slide-up; set `aria-hidden="true"` and `pointer-events: none` after completion; add `body.is-loading { overflow: hidden }` only briefly and make sure no-JS users aren't stuck (loader hidden by default unless JS adds class).
- Never gate content behind a 5-second intro.

More transition recipes: `references/interactions.md#8-page-transitions`.

### Accordion, tabs, dialog
- **Accordion**: `<details><summary>` with CSS `grid-template-rows: 0fr → 1fr` transition on the content wrapper (or `interpolate-size: allow-keywords` + `height` in modern browsers). Animate the chevron. Avoid removing content from DOM.
- **Tabs**: proper `role="tablist"`, `aria-selected`, arrow-key navigation; animate the indicator with FLIP/`transform`; panels hidden with `hidden` attribute.
- **Dialog**: native `<dialog>` + `showModal()` gives focus trapping and backdrop for free; animate with `@starting-style` + `transition-behavior: allow-discrete` (or GSAP) and close on backdrop click; `aria-labelledby` on the dialog.
- **Drawer/menu**: focus trap, Escape to close, body scroll lock with scrollbar-gutter compensation, `aria-expanded` on trigger, return focus on close. Keep under 400ms.

## Performance & cleanup

- Use event delegation for pointer listeners; never create observers or rAF loops per element when one batch works.
- `IntersectionObserver` for one-shot reveals/counters; unobserve after firing. Pause rAF loops when `document.hidden` or element offscreen.
- Animate only `transform`/`opacity`; for hover color changes use background/color transitions on small surfaces.
- Clean up listeners/observers/timelines in SPA component unmount; `gsap.context()`/`useGSAP` auto-revert.
- Test on a real phone with throttled CPU; check that cursor/tilt/hover code never runs on touch.
- Keyboard test every overlay and menu; run VoiceOver/NVDA spot check on the primary CTA and nav.

## Related skills

- `scroll-motion` — scroll reveals, pins, Lenis, progress.
- `explode-effects` — particle bursts, text explosion, shatter.
- `webgl-3d` — image hover distortion, hero canvases, tilt in 3D.
- `frontend-design` — token and accessibility gates (`references/launch-checklist.md`).

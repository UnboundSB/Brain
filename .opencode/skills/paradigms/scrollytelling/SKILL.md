---
name: scrollytelling
description: "Narrative scroll — sections as chapters, scrubbed scenes, pinned sticky side, scroll-linked reveals and SVG line drawing. Use when a page tells a story chapter-by-chapter on scroll: product origin stories, annual reports, case studies, explainers, manifestos."
triggers: [scrollytelling, narrative scroll, scroll story, chapters, scrub, pinned section, scroll-linked, story page, scroll reveal, line drawing]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# scrollytelling

> One-line truth: scrollytelling is a story told in chapters — if removing the scroll breaks the narrative, it is scrollytelling; if not, it is just a long page.

## When to use it
- Origin stories, annual reports, case studies, process explainers, manifestos
- One idea per chapter; the reader cannot get lost because order IS the content
- Data/argument that must land in sequence (problem → stakes → turn → resolution)

## When NOT to (and what to use instead)
- Reference/browseable content (docs, catalogs) → plain sections + anchor nav (`editorial-mag`)
- Single-viewport product hero → `split-screen-offset`
- Scroll gimmick on a page with no story → don't; a reveal is not a narrative
- Long-form article with no interaction → `editorial-mag`

## The exact recipe (ordered)
1. **Write the story first.** 3–5 chapters, one sentence each, in order. If a chapter can be reordered without loss, merge it.
2. **One column, one story.** No side-bars of competing content. Progress = scroll position.
3. **Lock the structure**: intro chapter (100svh) → N chapters (80–100svh each) → outro/CTA.
4. **Sticky side for context** (optional): a pinned visual/fact panel next to scrolling chapter text.
5. **Reveal on enter** with IntersectionObserver (`.is-in`), not on scroll math — transforms/opacity only.
6. **SVG line drawing** for the "aha" beat only: `stroke-dashoffset` tied to progress.
7. **Anchor nav** (chapter dots/labels) with `scroll-behavior: smooth` + `scroll-snap` optional.
8. **Content-first**: all copy readable with JS disabled; JS only adds motion.

## Tokens (copy-paste)
```css
:root {
  --ink: #16130f;
  --paper: #faf7f0;
  --accent: #c2410c;            /* one accent, used for rules + active dot */
  --chapter-min: 90svh;
  --sticky-top: 12svh;
  --reveal-dist: 28px;
  --reveal-dur: .7s;
  --ease-out: cubic-bezier(.22, 1, .36, 1);
  --measure: 62ch;              /* never set body copy wider */
}
```

## Minimal working pattern (copy-paste)
3-chapter skeleton, vanilla JS, no libraries:
```html
<nav class="chapter-nav" aria-label="Chapters">
  <a href="#ch-1">01 Origin</a><a href="#ch-2">02 Turn</a><a href="#ch-3">03 Proof</a>
</nav>
<main class="story">
  <section class="chapter intro"><h1>The field notebook</h1><p>Scroll — three chapters, one argument.</p></section>
  <div class="chapter split" id="ch-1">
    <aside class="sticky-pane"><span class="kicker">Chapter 01</span><strong>2019</strong></aside>
    <div class="chapter-body"><h2>A broken map</h2><p>Every survey began the same way…</p></div>
  </div>
  <div class="chapter split" id="ch-2">
    <aside class="sticky-pane"><svg viewBox="0 0 120 120" class="draw" aria-hidden="true"><circle cx="60" cy="60" r="44" /><path d="M60 16v88M16 60h88" /></svg></aside>
    <div class="chapter-body"><h2>The turn</h2><p>We stopped drawing maps and started reading terrain…</p></div>
  </div>
  <div class="chapter split" id="ch-3">
    <aside class="sticky-pane"><span class="kicker">Chapter 03</span><strong>4.2×</strong><span> faster surveys</span></aside>
    <div class="chapter-body"><h2>The proof</h2><p>Fourteen field teams, one season…</p></div>
  </div>
  <section class="chapter outro"><h2>Read the full report</h2><a class="cta" href="#report">Get the report</a></section>
</main>
<style>
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 1.05rem/1.65 Georgia, serif; }
.chapter { min-height: var(--chapter-min); display: grid; align-content: center; padding: 12svh 6vw; }
.split { grid-template-columns: minmax(220px, 5fr) 7fr; gap: 5vw; align-items: center; }
.sticky-pane { position: sticky; top: var(--sticky-top); align-self: start; border-left: 3px solid var(--accent); padding-left: 1.2rem; }
.sticky-pane strong { display: block; font-size: clamp(3rem, 9vw, 6rem); line-height: 1; }
.kicker { text-transform: uppercase; letter-spacing: .18em; font: 600 .72rem/1 system-ui, sans-serif; color: var(--accent); }
.chapter-body p { max-width: var(--measure); }
.draw circle, .draw path { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round;
  stroke-dasharray: 400; stroke-dashoffset: 400; transition: stroke-dashoffset 1.4s var(--ease-out); }
.is-in .draw circle, .is-in .draw path { stroke-dashoffset: 0; }
.reveal { opacity: 0; transform: translateY(var(--reveal-dist)); transition: opacity var(--reveal-dur) var(--ease-out), transform var(--reveal-dur) var(--ease-out); }
.reveal.is-in { opacity: 1; transform: none; }
.chapter-nav { position: fixed; right: 1.2rem; top: 50%; transform: translateY(-50%); display: grid; gap: .6rem; z-index: 10; }
.chapter-nav a { font: 600 .72rem system-ui, sans-serif; color: var(--ink); opacity: .45; text-decoration: none; }
.chapter-nav a.active { opacity: 1; color: var(--accent); }
.cta { display: inline-block; margin-top: 1rem; padding: .8rem 1.6rem; background: var(--ink); color: var(--paper); text-decoration: none; border-radius: 3px; }
@media (max-width: 720px) { .split { grid-template-columns: 1fr; } .sticky-pane { position: static; } .chapter-nav { display: none; } }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .reveal { transition: none; opacity: 1; transform: none; } .draw circle, .draw path { transition: none; stroke-dashoffset: 0; } }
</style>
<script>
const io = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.classList.toggle('is-in', e.isIntersecting);
}, { threshold: 0.35 });
document.querySelectorAll('.chapter-body, .sticky-pane').forEach(el => { el.classList.add('reveal'); io.observe(el); });
const navLinks = document.querySelectorAll('.chapter-nav a');
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) {
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  }
}, { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll('.split[id]').forEach(s => spy.observe(s));
</script>
```

## Optional: GSAP ScrollTrigger pin (only if you need true pinning)
Vanilla `position: sticky` covers most pins. Reach for ScrollTrigger only for scrub-tied timelines:
```js
// OPTIONAL — requires gsap + ScrollTrigger (CDN or npm). Not needed for the pattern above.
gsap.registerPlugin(ScrollTrigger);
gsap.to('.draw circle', { strokeDashoffset: 0, ease: 'none',
  scrollTrigger: { trigger: '#ch-2', start: 'top 80%', end: 'bottom 60%', scrub: true } });
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| chapters | 3–5 | more = drop-off; split into parts instead |
| chapter height | 80–100svh | intro/outro can be shorter |
| reveal distance | 16–40px | more reads as slop, not drama |
| reveal duration | .5–.9s | ease-out only, never bounce |
| sticky top offset | 8–15svh | clear of fixed nav |
| body measure | 55–68ch | wider kills line-tracking |
| IO threshold | .25–.45 | lower = earlier trigger |
| stroke draw | 1–1.6s | one beat per story, not per chapter |

## Common mistakes (✕ hard rules)
- ✕ More than 5 chapters (or chapters that work in any order — that's a list, not a story)
- ✕ Body copy or CTAs inside the pinned/sticky pane (sticky = context, not content)
- ✕ Reveal on every element — stagger 2–3 children max; a wall of fading boxes is noise
- ✕ Scroll-jacking / hijacked wheel (trapping the user). Scrub, don't cage
- ✕ Meaning conveyed only by motion — copy must stand alone with JS off
- ✕ Ignoring `prefers-reduced-motion` (mandatory fallback: all content visible, no transforms)
- ✕ 100svh chapters on mobile with browser-chrome jump — test on real device or use svh/lvh units

## Definition of done
- [ ] Story outline exists: ≤5 one-sentence chapters in fixed order
- [ ] Works with JS disabled (all copy visible; motion is enhancement only)
- [ ] Sticky pane contains context only (numeral/year/figure), never body text
- [ ] `prefers-reduced-motion` path verified — no transforms, all visible
- [ ] Anchor nav keyboard-reachable; focus order matches reading order
- [ ] Contrast ≥ 4.5:1 for all copy against its background
- [ ] 60fps on a mid-tier phone: only transform/opacity animated

## Related paradigms
- `editorial-mag` — the static cousin; use it when there is no sequence
- `horizontal-pan` — same scrubbing instinct, lateral axis; don't nest both
- `split-screen-offset` — the sticky-pane layout without the narrative
- `scroll-motion` — reveal machinery this paradigm reuses

---
name: stacking-cards
description: "Stacking/pinned cards on scroll (Apple-style) — position sticky + top-offset cascade with scale-down-behind, plus a CSS-only option and a GSAP ScrollTrigger variant. Use for feature walkthroughs, pricing tiers that reveal, and step-by-step product stories where each card parks and the next slides over."
triggers: [stacking cards, sticky stack, card stack, pinned cards, apple cards, scroll stack, cards pin on scroll]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# stacking-cards

> One-line truth: stacking works when every card parks at a slightly lower viewport line and shrinks — if they all stack at top: 0 you get one card and four hidden ones.

## When to use it
- Feature walkthroughs: 3-6 cards, each pinned in turn while the next slides over (Apple product pages)
- Pricing/plan reveals, step sequences, "what's in the box" sections
- Alternative to carousels when the content deserves full attention per step

## When NOT to (and what to use instead)
- Comparison matrices → `bento-grid` (simultaneous visibility wins)
- Pure narrative → `scrollytelling`
- Sequential STEPS where order must be obvious → numbered list; stacking hides the count
- More than ~6 cards → infinite pin-scroll fatigue; use a plain vertical list
- Reduced-motion users → static stacked list (mandatory fallback)

## The exact recipe (ordered)
1. **Structure**: a `.stack` wrapper (normal flow) containing N `.card` siblings. Each card is full-width, tall (70-100svh or fixed min-height), `position: sticky`.
2. **Cascade offsets**: card i gets `top: calc(var(--stack-top) + i * var(--stack-step))` — e.g. top 12vh, step 2.5vh. Each parked card peeks above the next.
3. **Scale-down behind**: as card i+1 covers card i, card i scales to ~0.92-0.96. CSS-only: apply a static scale per index (approximation); JS/GSAP: scrub scale from 1 → 0.92 across the covering scroll range.
4. **Shadow + rounding** sell the physical stack: 24px+ radius, deep soft shadow on each card edge.
5. **Content per card**: kicker, ONE outcome headline, 1-2 lines, one visual. If a card needs a paragraph, split it.
6. **Z-index**: natural DOM order works with sticky if cards don't create their own stacking contexts oddly — avoid transforms on the wrapper (transform breaks position: sticky ancestors' expected painting? no — transform on child is fine; transform on the sticky element itself is fine too; the killer is `overflow: hidden` on an ancestor).
7. **GSAP variant**: ScrollTrigger `pin: true, scrub: 1` per card for true pinned-scale with anticipation; kill sticky in that case.
8. **Reduced motion**: `prefers-reduced-motion: reduce` → static column, no sticky, no scale.

## Tokens (copy-paste)
```css
:root {
  --stack-top: 12vh;          /* first card parks here */
  --stack-step: 3vh;          /* each subsequent card parks lower... actually higher cascade — see note */
  --stack-scale-min: 0.92;    /* parked-behind card scale */
  --stack-radius: 28px;
  --stack-gap: 2rem;
  --stack-card-bg: #ffffff;
  --stack-ink: #0f172a;
  --stack-dim: #475569;
  --stack-shadow: 0 -12px 40px rgba(15, 23, 42, 0.18);
}
```

## Minimal working pattern (copy-paste, CSS-only)
```html
<section class="stack" aria-label="What ships in Northwind">
  <article class="card c1">
    <span class="kicker">01 — RECONCILE</span>
    <h2>Books close themselves.</h2>
    <p>Nightly auto-match across every account; exceptions pinged to Slack by 7am.</p>
  </article>
  <article class="card c2">
    <span class="kicker">02 — AUDIT</span>
    <h2>Every number has a receipt.</h2>
    <p>Each adjustment linked to source documents; export the full trail in one click.</p>
  </article>
  <article class="card c3">
    <span class="kicker">03 — REPORT</span>
    <h2>The board sees it live.</h2>
    <p>Stakeholders watch the close in real time — silence week, gone.</p>
  </article>
</section>
<style>
.stack { display: grid; gap: var(--stack-gap); max-width: var(--funnel-max, 1080px); margin: 0 auto; padding: 12vh 1.25rem 20vh; font-family: system-ui, sans-serif; }
.card { position: sticky; min-height: 68svh; border-radius: var(--stack-radius);
  padding: clamp(1.5rem, 5vw, 3.5rem); background: var(--stack-card-bg); color: var(--stack-ink);
  box-shadow: var(--stack-shadow); border: 1px solid #e2e8f0;
  display: flex; flex-direction: column; justify-content: center; gap: 0.8rem;
  transform-origin: center top; }
.c1 { top: var(--stack-top); z-index: 1; }
.c2 { top: calc(var(--stack-top) + var(--stack-step)); z-index: 2; }
.c3 { top: calc(var(--stack-top) + var(--stack-step) * 2); z-index: 3; }
.c1 { background: #eef2ff; } .c2 { background: #ecfeff; } .c3 { background: #fefce8; }
.kicker { font: 600 0.7rem/1 ui-monospace, monospace; letter-spacing: 0.14em; color: #4338ca; }
.card h2 { font-size: clamp(1.8rem, 5vw, 3.2rem); letter-spacing: -0.03em; line-height: 1.05; margin: 0; }
.card p { color: var(--stack-dim); font-size: 1.1rem; max-width: 52ch; margin: 0; }
@media (prefers-reduced-motion: reduce) {
  .card { position: static; min-height: auto; }
}
</style>
```

## GSAP variant (true scale-down scrub)
```html
<script src="gsap.min.js"></script><script src="ScrollTrigger.min.js"></script>
<script>
gsap.registerPlugin(ScrollTrigger);
// Each card scales from 1 to --stack-scale-min as the NEXT card scrolls over it
const cards = gsap.utils.toArray('.card');
cards.forEach((card, i) => {
  if (i === cards.length - 1) return;
  gsap.to(card, {
    scale: 0.92, ease: 'none',
    scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 12vh', scrub: true }
  });
});
// Note: with GSAP pinning, drop position: sticky and use pin per card instead:
// scrollTrigger: { trigger: card, start: 'top top+=96', end: '+=80%', pin: true, scrub: 1 }
</script>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| cards | 3–6 | more → pin fatigue; 3 is ideal |
| stack top offset | 8–16vh | below 8vh cards feel crammed |
| step per card | 2–4vh | peek must show kicker line at least |
| parked scale | 0.90–0.96 | below 0.88 text gets mushy |
| card min-height | 60–80svh | shorter = stack never reads as a deck |
| radius | 24–32px | big radius is mandatory for the "physical card" read |
| shadow | soft, upward-biased | `0 -12px 40px rgba(...)` |
| gap between cards | 1.5–3rem | scroll distance between parks |

## Common mistakes (✕ hard rules)
- ✕ All cards at `top: 0` (they fully overlap; the cascade is the entire effect)
- ✕ An ancestor with `overflow: hidden/auto/scroll` — silently kills `position: sticky`
- ✕ Transform-origin not set to `center top` (cards scale from center, overlap judders)
- ✕ Z-index wars instead of DOM order (sticky + DOM order is sufficient; extra z-index invites bugs)
- ✕ No reduced-motion fallback (pin-scroll is vestibular-hostile)
- ✕ 8+ cards in the stack (use a list; users cannot perceive progress)
- ✕ Paragraph-length card copy (one outcome, one line, one visual — or split)
- ✕ Cards of different heights without alignment discipline (keep min-height uniform)
- ✕ Animating box-shadow/blur on scroll (paint-expensive — animate transform/opacity only)

## Definition of done
- [ ] Cascade verified: each parked card visibly peeks (kicker visible) behind the next
- [ ] No ancestor overflow clipping; sticky works at 320px and desktop
- [ ] Reduced-motion path renders a clean static column
- [ ] Parked-card scale ≥ 0.90; text remains legible mid-transition
- [ ] 3–6 cards; each with one outcome line and ≤ 20 words of support
- [ ] 60fps scrub on mid-tier hardware; transform-only animation
- [ ] Contrast ≥ 4.5:1 on every card background (tinted cards need per-card checks)

## Related paradigms
- `landing-funnel` — the solution/features section is the canonical home for a card stack
- `bento-grid` — simultaneous alternative; pick bento when comparison matters more than sequence
- `scrollytelling` — narrative sibling; stacking cards when the beats are features, not story
- `tunnel-scroll` — cinematic alternative for launches; heavier on the GPU

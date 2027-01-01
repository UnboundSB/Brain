---
name: split-screen-offset
description: "50/50 or offset-ratio split with a sticky/pinned pane — editorial offsets, asymmetric grids, imagery overlapping the split. Use when two ideas share one screen: copy vs. visual, before vs. after, product vs. principle."
triggers: [split screen, 50/50, offset split, sticky pane, asymmetric grid, split layout, editorial split, overlap, two column hero]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# split-screen-offset

> One-line truth: the split is a tension device — both panes must argue with each other (word vs. image, old vs. new) or it is just a two-column page.

## When to use it
- Hero pairs: claim on one side, proof/imagery on the other
- Before/after, problem/solution, spec/story spreads
- Editorial features where one pane is a sticky index/visual while the other scrolls
- Product pages: sticky buy-box/visual beside scrolling detail

## When NOT to (and what to use instead)
- Three or more competing zones → bento grid (`bento-grid`)
- Sequential narrative → `scrollytelling`
- Reading-first long article → `editorial-mag` (split adds friction to prose)
- Mobile where both panes stack into an undifferentiated wall → collapse to single column (recipe step 6)

## The exact recipe (ordered)
1. **Name the tension** in one line ("manifesto vs. machine"). If you can't, stop.
2. **Pick the ratio**: 50/50 (neutral), 55/45 (soft editorial lean), 62/38 (strong editorial lean). Never beyond 70/30 — the minority pane becomes a sidebar.
3. **Lock panes with grid**: `grid-template-columns: 55fr 45fr` (or `minmax()` guards). Not floats, not table.
4. **Sticky pane**: `position: sticky; top: 0; height: 100svh` on the pane that should persist while the other scrolls.
5. **Break the grid deliberately** — one element only: an overlapping image/figure crossing the split via negative margin + `z-index`, or a full-width headline straddling both.
6. **Collapse < 900px** to one column; sticky pane becomes a normal block (or a short banner). Overlaps become simple stacks.
7. **Contrast per pane**: each pane keeps ≥ 4.5:1 text against ITS background — don't test only the average.

## Tokens (copy-paste)
```css
:root {
  --split-ratio: 55fr 45fr;      /* 1fr 1fr | 55fr 45fr | 62fr 38fr */
  --pane-pad: clamp(1.5rem, 5vw, 4rem);
  --ink-pane: #131417;           /* dark pane */
  --paper-pane: #f6f3ec;         /* light pane */
  --ink: #16130f;
  --paper: #f6f3ec;
  --accent: #b3432b;
  --overlap-x: -18%;             /* how far the overlap crosses the split */
  --z-overlap: 5;
}
```

## Minimal working pattern (copy-paste)
Editorial split, sticky media pane + overlapping figure:
```html
<section class="split">
  <div class="pane pane-dark">
    <span class="kicker">The Atelier</span>
    <h1>Form follows<br>the hand.</h1>
    <p class="lede">Objects made slowly, for rooms that stay quiet.</p>
    <a class="cta" href="#visit">Book a visit</a>
  </div>
  <div class="pane pane-light">
    <figure class="overlap">
      <svg viewBox="0 0 300 380" role="img" aria-label="Stem vase, terracotta on linen">
        <rect width="300" height="380" fill="#e7dfd2"/>
        <path d="M150 60c-38 0-52 44-52 78 0 52 30 66 30 108 0 34-14 46-14 74h72c0-28-14-40-14-74 0-42 30-56 30-108 0-34-14-78-52-78z" fill="#b3432b"/>
        <rect x="0" y="330" width="300" height="50" fill="#d8cfbd"/>
      </svg>
      <figcaption>No. 04 — Stem vase, fired terracotta</figcaption>
    </figure>
    <div class="scroll-copy">
      <h2>Why slow</h2>
      <p>Every vessel begins as a coil on the wheel…</p>
      <h2>Why here</h2>
      <p>The kiln sits behind the studio; you can smell the firing from the door…</p>
    </div>
  </div>
</section>
<style>
.split { display: grid; grid-template-columns: var(--split-ratio); min-height: 100svh; }
.pane { padding: var(--pane-pad); position: relative; }
.pane-dark { background: var(--ink-pane); color: var(--paper); display: flex; flex-direction: column; justify-content: center; gap: 1.2rem; }
.pane-dark h1 { font: 400 clamp(2.6rem, 6.5vw, 5rem)/1.02 Georgia, serif; margin: 0; letter-spacing: -0.02em; }
.kicker { text-transform: uppercase; letter-spacing: .22em; font: 600 .72rem system-ui, sans-serif; color: #e0a458; }
.lede { color: rgba(246,243,236,.85); max-width: 34ch; font-size: 1.1rem; }
.cta { align-self: start; padding: .75rem 1.5rem; border: 1px solid rgba(246,243,236,.6); color: var(--paper); text-decoration: none; border-radius: 2px; font: 600 .85rem system-ui, sans-serif; }
.cta:hover { background: var(--paper); color: var(--ink-pane); }
.pane-light { background: var(--paper-pane); color: var(--ink); }
.overlap { width: min(78%, 340px); margin: 8svh 0 3rem var(--overlap-x); z-index: var(--z-overlap); position: relative; box-shadow: 0 24px 60px rgba(19,20,23,.35); background: #e7dfd2; }
.overlap svg { display: block; width: 100%; height: auto; }
.overlap figcaption { font: .78rem/1.4 system-ui, sans-serif; color: #5c554a; padding: .6rem .2rem; }
.scroll-copy h2 { font: 400 1.6rem Georgia, serif; border-top: 1px solid #d5cfc0; padding-top: 1.2rem; }
.scroll-copy p { max-width: 52ch; line-height: 1.65; }
@media (max-width: 900px) {
  .split { grid-template-columns: 1fr; }
  .overlap { margin: -12svh auto 2rem; }
}
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
</style>
```

## Offset variants
- **Sticky dark pane + scrolling light pane**: sticky the dark pane (`position: sticky; top: 0; height: 100svh`) for a "constant claim, accumulating evidence" read.
- **62/38 image-heavy**: large imagery pane + narrow spec rail with hairline-ruled facts.
- **Headline straddle**: absolutely-positioned full-width `<h1>` across the split with `mix-blend-mode: difference` — verify contrast in both panes before shipping.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| ratio | 50/50 · 55/45 · 62/38 | >70/30 becomes a sidebar |
| pane min-height | 100svh sticky / auto scroll | sticky pane = context only |
| overlap travel | −8% to −22% | one overlapping element max |
| overlap z-index | 2–10 | above both panes, below nav |
| grid fallback bp | 800–980px | below → single column |
| headline clamp | 2.4–6rem | tighten leading ≤ 1.05 |

## Common mistakes (✕ hard rules)
- ✕ Splitting without a tension (two decorative halves) — name the argument first
- ✕ More than one grid-breaking overlap — the second one cancels the first
- ✕ `position: sticky` on a pane whose parent has `overflow: hidden` — sticky silently dies; check ancestors
- ✕ Overlap via huge empty padding/margin hacks instead of negative margin + z-index
- ✕ Body copy or forms inside the sticky pane (it can't scroll away — it becomes a trap on short screens)
- ✕ Testing contrast only on the average background — check each pane separately
- ✕ Keeping the split on < 900px (two 45vw columns of prose = unreadable measure)

## Definition of done
- [ ] Ratio named and justified (50/50, 55/45, or 62/38) — visible in code as fr units
- [ ] Exactly one element breaks the grid (overlap or straddle), with explicit z-index
- [ ] Sticky pane contains context only; scrolling pane carries the content
- [ ] Single-column collapse verified at 360px with no horizontal overflow
- [ ] Text ≥ 4.5:1 on EACH pane; focus order follows DOM = reading order
- [ ] No ancestor of the sticky pane clips overflow

## Related paradigms
- `editorial-mag` — same typography; use it when the article IS the page
- `scrollytelling` — pinned pane + chapters; use when order matters
- `horizontal-pan` — lateral sibling for step sequences
- `bento-grid` — when you need more than two zones

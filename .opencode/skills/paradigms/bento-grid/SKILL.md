---
name: bento-grid
description: "Bento-box modular tiles of varied spans on a 12-column grid (grid-template-areas / grid-auto-flow dense). Use for feature sections, dashboard overviews, integration galleries and 'everything at a glance' marketing blocks — tile types: big-stat, screenshot, list, quote, CTA. 8-14px gaps, generous radii, hover raise."
triggers: [bento grid, bento box, modular tiles, grid tiles, feature grid, varied spans, bento layout, mosaic grid]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# bento-grid

> One-line truth: bento works when every tile earns its size — a 2x2 tile with the same content density as a 1x1 tile is just a bigger empty box.

## When to use it
- Feature sections: 6-9 capabilities shown at a glance without tabs or accordions
- Product/dashboard overviews and "everything included" marketing blocks
- Integration/logo galleries, metric walls, comparison snapshots
- Portfolios and case-study indexes

## When NOT to (and what to use instead)
- Long-form reading order with a narrative arc → `editorial-mag` / inverted-pyramid `scan-patterns`
- Sequential walkthroughs where order matters → `stacking-cards`
- Simple 3-up equal features with no hierarchy → plain 3-col grid; bento adds nothing
- Dense data tables → real table/grid semantics, not tiles

## The exact recipe (ordered)
1. **Inventory content first, then size tiles by importance** — hero stat gets 2x2, supporting points 1x1/2x1, CTA 1x1. If every tile is equal, you don't have a bento, you have a grid.
2. **12-column grid**, `grid-auto-flow: dense`, fixed row unit (e.g. `grid-auto-rows: minmax(140px, auto)`).
3. **Spans from content**: big-stat 2x2, screenshot 2x2 or 2x1, list 1x2, quote 2x1, CTA 1x1. Mix — never two adjacent 2x2s.
4. **Gap 10-16px** (12px default), **radius 20-28px** — bento reads soft, not sharp.
5. **Tile internals**: kicker label (mono/caps), headline/stat, one line of support, optional visual. Text-heavy tiles get solid scrims behind text.
6. **Hover raise**: `translateY(-4px)` + deeper shadow, 200ms. Decorative only — content must not depend on hover (touch devices).
7. **Responsive collapse**: ≤900px → 6-col, spans halve; ≤560px → single column, every span resets to `auto` / `1 / -1`. Reset order: reset spans first, then gap, then radius.
8. **Contrast**: tile text ≥ 4.5:1 on its tile fill — verify per-tile, tiles often sit on tinted backgrounds.

## Tokens (copy-paste)
```css
:root {
  --bento-gap: 12px;            /* 10–16px */
  --bento-radius: 24px;         /* 20–28px */
  --bento-tile: #f8fafc;        /* light tile on white page */
  --bento-tile-2: #eef2ff;      /* accent-tinted tile */
  --bento-ink: #0f172a;         /* 17.7:1 on --bento-tile */
  --bento-dim: #475569;         /* 7.3:1 on --bento-tile */
  --bento-line: #e2e8f0;
  --bento-accent: #4338ca;      /* 7.0:1 on #fff */
  --bento-shadow: 0 1px 2px rgba(15,23,42,.06), 0 8px 24px rgba(15,23,42,.06);
  --bento-shadow-hover: 0 2px 4px rgba(15,23,42,.08), 0 18px 44px rgba(15,23,42,.14);
}
```

## Minimal working pattern (copy-paste)
```html
<section class="bento" aria-label="What ships in Northwind">
  <article class="tile t-stat">
    <span class="kicker">RECONCILIATION</span>
    <strong class="big">97.4%</strong>
    <p>of accounts auto-matched nightly, zero manual ticks.</p>
  </article>
  <article class="tile t-shot">
    <span class="kicker">LIVE BOARD</span>
    <svg viewBox="0 0 300 150" role="img" aria-label="Dashboard preview">
      <rect x="0" y="0" width="300" height="150" rx="10" fill="#1e293b"/>
      <rect x="16" y="18" width="180" height="14" rx="7" fill="#38bdf8"/>
      <rect x="16" y="44" width="268" height="8" rx="4" fill="#334155"/>
      <rect x="16" y="62" width="240" height="8" rx="4" fill="#334155"/>
      <rect x="16" y="80" width="252" height="8" rx="4" fill="#334155"/>
      <rect x="16" y="112" width="90" height="20" rx="10" fill="#4338ca"/>
    </svg>
    <p>Stakeholders watch the close live — no more status email.</p>
  </article>
  <article class="tile t-list">
    <span class="kicker">IN THE BOX</span>
    <ul><li>Nightly auto-recon</li><li>Audit trail export</li><li>Slack exception pings</li><li>Multi-entity close</li><li>SOC 2 Type II</li></ul>
  </article>
  <figure class="tile t-quote">
    <blockquote>“Close went from five days to four hours. The board noticed.”</blockquote>
    <figcaption>Priya Raman — VP Finance, Helios</figcaption>
  </figure>
  <article class="tile t-cta">
    <h3>See your own ledger close.</h3>
    <a href="#signup">Start free trial</a>
  </article>
</section>
<style>
.bento { display: grid; grid-template-columns: repeat(12, 1fr); grid-auto-rows: minmax(150px, auto);
  grid-auto-flow: dense; gap: var(--bento-gap); max-width: var(--funnel-max, 1120px); margin: 0 auto; padding: 1rem; font-family: system-ui, sans-serif; }
.tile { background: var(--bento-tile); border: 1px solid var(--bento-line); border-radius: var(--bento-radius);
  padding: 1.4rem 1.5rem; display: flex; flex-direction: column; gap: 0.6rem; color: var(--bento-ink);
  box-shadow: var(--bento-shadow); transition: transform .2s ease, box-shadow .2s ease; }
.tile:hover { transform: translateY(-4px); box-shadow: var(--bento-shadow-hover); }
.kicker { font: 600 0.68rem/1 ui-monospace, monospace; letter-spacing: 0.14em; color: var(--bento-accent); }
.t-stat  { grid-column: span 4; grid-row: span 2; background: var(--bento-tile-2); justify-content: center; }
.t-shot  { grid-column: span 8; grid-row: span 2; }
.t-list  { grid-column: span 4; grid-row: span 2; }
.t-quote { grid-column: span 5; }
.t-cta   { grid-column: span 3; background: var(--bento-ink); color: #fff; justify-content: center; align-items: start; }
.big { font-size: clamp(3rem, 7vw, 4.6rem); letter-spacing: -0.04em; line-height: 1; }
.t-shot svg { width: 100%; height: auto; }
.t-cta h3 { margin: 0; font-size: 1.3rem; letter-spacing: -0.02em; }
.t-cta a { color: #fff; background: var(--bento-accent); padding: 0.65rem 1.3rem; border-radius: 999px; text-decoration: none; font-weight: 700; }
.t-quote blockquote { margin: 0; font-size: 1.15rem; line-height: 1.4; }
.t-quote figcaption { color: var(--bento-dim); font-size: 0.85rem; }
@media (max-width: 900px) {
  .bento { grid-template-columns: repeat(6, 1fr); }
  .t-stat, .t-shot, .t-list { grid-column: span 6; } .t-stat, .t-shot { grid-row: auto; }
  .t-quote, .t-cta { grid-column: span 3; }
}
@media (max-width: 560px) {
  .bento { grid-template-columns: 1fr; grid-auto-rows: auto; }
  .tile { grid-column: 1 / -1 !important; grid-row: auto !important; }
}
@media (prefers-reduced-motion: reduce) { .tile { transition: none; } .tile:hover { transform: none; } }
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| gap | 10–16px | <8 = cramped; >18 = disconnected |
| radius | 20–28px | pairs with soft shadows, never sharp borders |
| row unit | minmax(140px, auto) | fixed rows only if all content fits |
| spans | 1x1, 2x1, 1x2, 2x2 | never 3x3; max two 2x2 per section |
| tiles per section | 5–7 | more → cognitive overload |
| hover lift | -3 to -5px, 150–250ms | transform only |
| collapse breakpoints | 900px → 6-col; 560px → 1-col | reset spans before reflowing |

## Common mistakes (✕ hard rules)
- ✕ Equal-size tiles everywhere (that's a grid, not a bento — kill the hierarchy)
- ✕ 2x2 tile with 1x1 content density (underfilled spans are the #1 bento failure)
- ✕ `grid-auto-flow: dense` without checking DOM order for screen readers (dense reorders visuals, not semantics — fix reading order first)
- ✕ Hover-only content (tooltips/reveals invisible on touch)
- ✕ Text on tinted tile fills without re-checking 4.5:1 contrast per tile
- ✕ Gap < 8px with large radii (tiles visually merge into one blob)
- ✕ Forgetting the small-screen span reset (tiles stuck at span 8 = horizontal overflow)
- ✕ More than 7 tiles — bento is a highlight reel, not a sitemap

## Definition of done
- [ ] Span hierarchy reflects content priority (biggest tile = most important message)
- [ ] No overflow at 320px; spans reset to full width below 560px
- [ ] Contrast ≥ 4.5:1 on every tile fill, including accent-tinted ones
- [ ] Hover raise is transform-only and disabled under reduced motion
- [ ] DOM reading order matches visual importance; dense flow verified with SR
- [ ] 5–7 tiles, mixed spans, no adjacent same-size 2x2s

## Related paradigms
- `landing-funnel` — bento is ideal for the solution/features section inside a funnel
- `stacking-cards` — when order and sequence matter more than simultaneity
- `elevation-depth` — shadow/tonal pairing for tile hover states
- `scan-patterns` — Z-flow through tiles: hero tile top-left, CTA tile bottom-right

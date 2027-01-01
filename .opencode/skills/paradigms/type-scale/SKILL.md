---
name: type-scale
description: "Modular typographic scale with clamp()-based fluid sizing — pick a ratio, generate the ramp, ship reading-grade line-heights and measure. Use when a design needs consistent heading/body sizes, fluid responsive type, or a rhythm system: font-size, clamp, line-height, text-wrap, balanced headings, ch measure, type ramp."
triggers: [type scale, modular scale, fluid type, clamp font size, text-wrap balance, line-height, measure ch, tabular nums, vertical rhythm, fluid typography]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# type-scale

> One-line truth: pick ONE ratio, derive every size from it, and let `clamp()` do the responsive work — a type system is a formula, not a pile of ad-hoc sizes.

## When to use it
- Starting any design system, marketing site, doc, or app where headings/body must harmonize
- Replacing magic `font-size: 19px` decisions with a defensible ramp
- Fluid type that scales smoothly between mobile and desktop without breakpoint jumps

## When NOT to (and what to use instead)
- Single-display hero typography as the whole design → `kinetic-typography` (motion is the message)
- Long-form editorial-heavy layouts → this scale plus `editorial-layout` for multi-column flow
- Dense data grids where column alignment matters more than hierarchy → this scale + `tabular-nums` only
- Hostile to reading because content is stylized (zine/brutalist) → `zine-collage` — but keep 1.5+ line-height regardless

## The exact recipe (ordered)
1. **Pick a base size**: 100% = 16px (`1rem`). Don't fight the browser default.
2. **Pick ONE ratio** from the table below. Minor Third (1.2) for dense UI, Major Third (1.25) for marketing, Perfect Fourth (1.333) for editorial.
3. **Compute the ramp**: `size(n) = base × ratio^n`. Positive n for headings, negative for captions/micro.
4. **Fluid-ify with `clamp()`**: `clamp(min, preferred, max)` where preferred = `rem + vw` so it scales with viewport.
5. **Set line-height by size**: display 1.05–1.15 → heading 1.2–1.3 → body 1.5–1.65. Inversely proportional to size.
6. **Constrain measure**: body text `max-width: 65ch` (fires at 55–75ch).
7. **Two families max + one mono**. Nothing else. Load only the weights you use.
8. **`font-variant-numeric: tabular-nums`** on data tables, prices, timers, counters.

## Ratio table
| Ratio | Name | Character |
|---|---|---|
| 1.125 | Major Second | Dense UI, dashboards, compact apps |
| 1.2 | Minor Third | UI default — safe, calm, legible |
| 1.25 | Major Third | Marketing sites, product pages |
| 1.333 | Perfect Fourth | Editorial, docs, long-form |
| 1.414 | Aug. Fourth | Bold contrast, posters |
| 1.5 | Perfect Fifth | Dramatic display hierarchy |
| 1.618 | Golden Ratio | Maximum drama; display only |

## Tokens (copy-paste)
```css
:root {
  --ratio: 1.25; /* Major Third — change once, whole ramp shifts */
  --step--1: clamp(0.75rem, 0.72rem + 0.15vw, 0.8rem);    /* caption/micro */
  --step-0:  clamp(1rem, 0.96rem + 0.2vw, 1.125rem);      /* body */
  --step-1:  clamp(1.25rem, 1.18rem + 0.35vw, 1.4rem);    /* h4 / lead */
  --step-2:  clamp(1.563rem, 1.44rem + 0.6vw, 1.75rem);   /* h3 */
  --step-3:  clamp(1.954rem, 1.75rem + 1vw, 2.2rem);      /* h2 */
  --step-4:  clamp(2.441rem, 2.1rem + 1.7vw, 2.75rem);    /* h1 */
  --step-5:  clamp(3.052rem, 2.5rem + 2.7vw, 3.5rem);     /* display */
  --font-body: 'Inter', system-ui, sans-serif;
  --font-display: 'Fraunces', Georgia, serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;
  --leading-display: 1.08;
  --leading-heading: 1.25;
  --leading-body: 1.6;
  --measure: 65ch;
}
```

## Minimal working pattern (copy-paste)
```html
<article class="prose">
  <p class="eyebrow">Release notes</p>
  <h1>Fluid type, one ratio, zero breakpoint jumps.</h1>
  <p class="lead">Body copy wraps at 65ch and holds a 1.6 leading so the page breathes.</p>
  <h2>Why clamp beats media queries</h2>
  <p>Sizes scale on a slope, not in steps — no jump when the viewport crosses 768px.</p>
</article>
<style>
.prose { max-width: var(--measure); font-family: var(--font-body);
  font-size: var(--step-0); line-height: var(--leading-body); color: #1c1c1e; }
.eyebrow { font-size: var(--step--1); text-transform: uppercase; letter-spacing: .08em;
  font-weight: 600; color: #555; margin-bottom: .5rem; }
h1 { font-family: var(--font-display); font-size: var(--step-4);
  line-height: var(--leading-display); text-wrap: balance; margin: 0 0 .5em; }
h2 { font-size: var(--step-3); line-height: var(--leading-heading);
  text-wrap: balance; margin: 1.5em 0 .4em; }
.lead { font-size: var(--step-1); line-height: 1.5; color: #3a3a3c; text-wrap: pretty; }
p { max-width: var(--measure); text-wrap: pretty; }
.data { font-variant-numeric: tabular-nums; font-family: var(--font-mono); }
@media (prefers-reduced-motion: no-preference) { h1 { scroll-margin-top: 2rem; } }
</style>
```

## Vertical rhythm
Baseline rhythm without the ritual: make body `line-height` the unit (e.g. `1.6 × 1rem = 25.6px` ≈ 1.6rem). Set heading margins as multiples of that unit (`margin-bottom: 1.6rem`) so blocks land on the same invisible grid. Don't obsess over a hard baseline grid for mixed fonts — rhythm via consistent spacing multiples is enough for 95% of work.

## Generated ramp (check your math)
Base 1rem, ratio 1.25: step −1 = 0.8rem, 0 = 1rem, 1 = 1.25rem, 2 = 1.563rem, 3 = 1.953rem, 4 = 2.441rem, 5 = 3.052rem. If a layout "needs" 1.4rem, it needs step 1 or step 2 — never a new token. Fold caption sizes into step −1; fold display into step 5. Seven steps is the whole system.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| ratio | 1.125–1.333 body, 1.414–1.618 display | one ratio per project |
| body size | 1rem–1.125rem | never below 1rem for paragraphs |
| display line-height | 1.05–1.15 | tight, multi-line OK |
| body line-height | 1.5–1.65 | 1.6 default |
| measure | 55–75ch (target 65ch) | `max-width`, not fixed `width` |
| families | ≤ 2 + 1 mono | each extra family = weight budget |
| font-size clamp min | ≥ 0.75rem (caption) | below 12px fails a11y |
| `text-wrap: balance` | headings ≤ 6 lines | longer = perf hit, use `pretty` |

## Common mistakes (✕ hard rules)
- ✕ Picking sizes per-element instead of one ratio (the ramp drifts, page feels uncalibrated)
- ✕ Body text under 1rem / 16px — zoomed-out mobile users get 12px paragraphs
- ✕ Line-height 1.0–1.2 on multi-line body copy (lines collide; descenders touch ascenders)
- ✕ More than 2 text families + 1 mono (weight bloat, muddy hierarchy)
- ✕ `text-wrap: balance` on 10-line paragraphs (expensive layout, no benefit)
- ✕ Measure wider than 75ch for body text (the eye loses the line return)
- ✕ `vw`-only fluid sizes with no rem floor/ceiling (unreadable at 320px and 4K)
- ✕ Proportional numerals in tables/prices (columns jitter) — use `tabular-nums`

## Definition of done
- [ ] One `--ratio` declared; every `--step-*` derives from it
- [ ] All sizes use `clamp()` with a rem floor and ceiling
- [ ] Body measure ≤ 75ch; verified at 320px and 1440px
- [ ] Headings use `text-wrap: balance` (or `pretty` for lead paragraphs)
- [ ] Line-height shrinks as size grows; body ≥ 1.5
- [ ] ≤ 2 families + 1 mono; only used weights are loaded
- [ ] Data UI uses `tabular-nums`
- [ ] Contrast of smallest text (captions) ≥ 4.5:1

## Related paradigms
- `editorial-layout` — multi-column reading; pairs with this scale directly
- `kinetic-typography` — when display type must move
- `contrast-accessibility` — verify the small end of the ramp passes AA
- `spacing-density` — vertical rhythm shares the same 1.6rem unit
- `gradient-ink` — gradient text on display sizes only; body copy stays solid

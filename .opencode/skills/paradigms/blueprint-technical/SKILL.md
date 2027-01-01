---
name: blueprint-technical
description: "Blueprint/technical-drawing aesthetic — off-white paper with cobalt or graphite ink, OR blueprint blue with white linework. Grid paper backgrounds, dashed dimension lines, arrow markers, crosshair coordinates, 'fig. N' captions, mono labels with grotesk headings. For engineering, dev-tool, infrastructure and docs pages that should feel like precision instruments."
triggers: [blueprint style, technical drawing, engineering aesthetic, grid paper background, dimension lines, blueprint page, technical diagram, drafting aesthetic]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# blueprint-technical

> One-line truth: every element is either a drawing, an annotation, or a measurement — if it isn't, it doesn't belong on the sheet.

## When to use it
- Dev-tool / infrastructure / hardware product pages and docs
- Architecture decision records, API references, RFCs-as-pages
- Pricing or spec sheets that gain trust from precision ("measured, not marketed")

## When NOT to (and what to use instead)
- Consumer, emotional, or lifestyle brands → `riso-print` or `clay-morphism`
- Playful/kids or bold-culture pages → `memphis` / `neo-brutalism`
- Long-form prose reading → light paper with plain typography, no grid noise behind text
- Dark "hacker" terminal mood → `terminal` paradigm, not blueprint

## The exact recipe (ordered)
1. **Choose your sheet**: (a) off-white paper (#f7f5ef) + cobalt (#1d4ed8) / graphite (#2b2f36) linework, or (b) blueprint blue (#0f3d6e) + white (#eaf2ff) linework. Never blend the two modes.
2. **Draw the grid first** — CSS `linear-gradient` graph paper: minor lines every 8px, major every 40/80px. Fade minor lines hard (low contrast).
3. **Lock typography**: grotesk/condensed sans for headings, mono (`ui-monospace`) for labels, coordinates, figure numbers, spec values. All caps + wide letterspacing for micro-labels.
4. **Dimension everything** worth trusting — dashed extension lines with arrow markers and a mono value label (`<svg>` markers, see pattern).
5. **Annotate like a drawing**: crosshair `+` registration marks in corners, "FIG. 1" captions under every diagram, coordinate readouts (`X:0412 Y:0088`), revision tags (`REV C`).
6. **One accent discipline**: cobalt for construction lines/CTAs only. Everything else is ink on paper.
7. **Borders are 1px hairlines** with square or 2px corners — blueprints don't have soft shadows.

## Tokens (copy-paste)
```css
:root {
  --bp-paper: #f7f5ef;              /* mode A: sheet */
  --bp-ink: #1d4ed8;                /* mode A: cobalt construction lines */
  --bp-graphite: #2b2f36;           /* mode A: headings, body ink */
  --bp-grid-minor: rgba(29, 78, 216, 0.10);
  --bp-grid-major: rgba(29, 78, 216, 0.22);
  --bp-blueprint: #0f3d6e;          /* mode B: sheet */
  --bp-line: #eaf2ff;               /* mode B: linework */
  --bp-line-dim: rgba(234, 242, 255, 0.35);
  --bp-label: 0.68rem;              /* mono micro-label size */
  --bp-hairline: 1px solid var(--bp-ink);
}
```

## Minimal working pattern (copy-paste)
Off-white sheet, grid paper via CSS gradients, one dimensioned SVG diagram, one spec card:
```html
<section class="sheet">
  <header class="sheet-head">
    <span class="tag">FIG. 1 — INGEST PATH</span>
    <span class="coord">X:0412 · Y:0088 · REV C</span>
  </header>
  <h1>Pipelines, measured.</h1>
  <svg class="diagram" viewBox="0 0 720 260" role="img" aria-label="Dimensioned diagram of a three-stage ingest pipeline">
    <defs>
      <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="#1d4ed8"/>
      </marker>
    </defs>
    <!-- boxes: the "components" -->
    <rect x="20" y="90" width="160" height="70" fill="none" stroke="#1d4ed8" stroke-width="1.5"/>
    <rect x="280" y="90" width="160" height="70" fill="none" stroke="#1d4ed8" stroke-width="1.5"/>
    <rect x="540" y="90" width="160" height="70" fill="none" stroke="#1d4ed8" stroke-width="1.5"/>
    <!-- flow arrows -->
    <line x1="180" y1="125" x2="276" y2="125" stroke="#1d4ed8" stroke-width="1.5" marker-end="url(#arrow)"/>
    <line x1="440" y1="125" x2="536" y2="125" stroke="#1d4ed8" stroke-width="1.5" marker-end="url(#arrow)"/>
    <!-- dimension line with arrows both ends -->
    <line x1="20" y1="200" x2="700" y2="200" stroke="#2b2f36" stroke-width="1" stroke-dasharray="6 4" marker-start="url(#arrow)" marker-end="url(#arrow)"/>
    <line x1="20" y1="185" x2="20" y2="215" stroke="#2b2f36" stroke-width="1"/>
    <line x1="700" y1="185" x2="700" y2="215" stroke="#2b2f36" stroke-width="1"/>
    <text x="360" y="192" text-anchor="middle" font-family="ui-monospace, monospace" font-size="12" fill="#2b2f36">680 mm overall · 3 stages</text>
    <!-- component labels -->
    <text x="100" y="128" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" fill="#2b2f36">COLLECT</text>
    <text x="360" y="128" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" fill="#2b2f36">NORMALIZE</text>
    <text x="620" y="128" text-anchor="middle" font-family="ui-monospace, monospace" font-size="13" fill="#2b2f36">SERVE</text>
  </svg>
  <figure class="card">
    <figcaption>FIG. 2 — THROUGHPUT, P99 BY STAGE</figcaption>
    <dl>
      <div><dt>COLLECT</dt><dd>41 ms</dd></div>
      <div><dt>NORMALIZE</dt><dd>12 ms</dd></div>
      <div><dt>SERVE</dt><dd>9 ms</dd></div>
    </dl>
  </figure>
</section>
<style>
.sheet { background-color: var(--bp-paper);
  background-image:
    linear-gradient(var(--bp-grid-minor) 1px, transparent 1px),
    linear-gradient(90deg, var(--bp-grid-minor) 1px, transparent 1px),
    linear-gradient(var(--bp-grid-major) 1px, transparent 1px),
    linear-gradient(90deg, var(--bp-grid-major) 1px, transparent 1px);
  background-size: 8px 8px, 8px 8px, 40px 40px, 40px 40px;
  color: var(--bp-graphite); padding: 3rem clamp(1.25rem, 5vw, 4rem);
  font-family: ui-sans-serif, system-ui, sans-serif; }
.sheet-head { display: flex; justify-content: space-between; border-bottom: var(--bp-hairline);
  padding-bottom: .6rem; margin-bottom: 2rem; }
.tag, .coord, figcaption, dt { font-family: ui-monospace, "SF Mono", Consolas, monospace;
  font-size: var(--bp-label); letter-spacing: .12em; text-transform: uppercase; color: var(--bp-ink); }
.sheet h1 { font-size: clamp(2.2rem, 6vw, 3.6rem); letter-spacing: -0.02em; margin: 0 0 1.5rem; color: var(--bp-graphite); }
.diagram { width: 100%; height: auto; background: rgba(255,255,255,.5); border: var(--bp-hairline); }
.card { margin-top: 1.5rem; border: var(--bp-hairline); padding: 1.25rem 1.5rem; background: #fffdf7;
  max-width: 480px; }
.card dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: .75rem 0 0; }
.card dd { font-family: ui-monospace, monospace; font-size: 1.35rem; margin: .15rem 0 0; color: var(--bp-graphite); }
</style>
```

## Mode B: blueprint blue sheet
Swap the tokens, keep the geometry: sheet `#0f3d6e`, linework `#eaf2ff`, grid lines `rgba(234,242,255,.12)` minor / `.28` major, headings white, mono labels `#9ecbff`. Grid on dark reads as cyanotype — ideal for hero bands, not for long docs.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| minor grid | every 6–10px, alpha ≤ .12 | must whisper |
| major grid | every 4–5 minors, alpha .18–.28 | structure, not noise |
| mono label size | .62–.75rem | always uppercase, letterspacing .1–.14em |
| hairline border | 1px | 2px only for outer sheet frame |
| corner radius | 0–3px | blueprints have no pill buttons |
| ink coverage | ≤ 15% of pixels cobalt | accent discipline |
| dash pattern | `5 4` to `8 5` | longer dashes = hidden/extension lines |

## Common mistakes (✕ hard rules)
- ✕ Grid lines dark enough to fight body text — minor alpha must stay ≤ .12
- ✕ Mixing mode A and mode B on one sheet (paper + dark panel)
- ✕ Sans-serif for coordinates/spec values — numbers always go mono
- ✕ Dropping a soft box-shadow or 16px radius card onto the sheet — flat hairlines only
- ✕ Decorative arrows with no dimension meaning — every arrow measures or flows
- ✕ Gradients/glassmorphism on diagrams — drawings are flat ink
- ✕ "FIG." captions without a number, or numbers out of order — engineers notice

## Definition of done
- [ ] One mode chosen (A paper or B cyanotype), applied consistently
- [ ] Grid present but text over it still ≥ 4.5:1 (scrim behind long prose if needed)
- [ ] All numeric/spec values set in mono; headings in grotesk
- [ ] At least one dimension line, arrow marker, or coordinate readout — the "proof of drawing"
- [ ] Figures captioned "FIG. N" sequentially
- [ ] No shadows, no blur, no pill radii anywhere
- [ ] SVG diagrams have `role="img"` and `aria-label`

## Related paradigms
- `design-tokens` — token discipline this page depends on
- `aurora-mesh` — never on the same page; glow kills drafting precision
- `surface-textures` — subtle paper grain under mode A is allowed (alpha ≤ .04)
- `swiss-international` — shares grotesk+grid DNA; swiss is typography-led, blueprint is drawing-led

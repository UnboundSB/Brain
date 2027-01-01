---
name: editorial-mag
description: "Magazine/editorial layout — serif display + grotesk body, 12-col grid with asymmetric placement, ruled hairlines, drop caps, pull quotes (::before ornament), oversized numerals, section kickers. Use when a page should read like a printed magazine spread: features, essays, manifestos, annual letters."
triggers: [editorial layout, magazine layout, editorial design, drop cap, pull quote, serif display, magazine spread, byline, kicker, print-inspired]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# editorial-mag

> One-line truth: editorial design is 90% typography discipline and 10% rules — remove the hairlines and the hierarchy still holds, remove the hierarchy and the hairlines are decoration.

## When to use it
- Features, essays, annual letters, manifestos, interview transcripts
- Dek/byline/kicker metadata that deserves its own typographic rank
- Asymmetric 12-col placement beats centered single columns for anything with a "front of the book" feel

## When NOT to (and what to use instead)
- App UI / dashboards → product layout, not editorial
- Short marketing hero → `split-screen-offset`
- Sequential story with scroll beats → `scrollytelling`
- Dense reference docs → plain prose with a real TOC; ornament is noise there

## The exact recipe (ordered)
1. **Set the type system first**: serif display (Georgia/Charter/`"Iowan Old Style"`), grotesk for metadata/kickers (system-ui). Two families, max three weights of each.
2. **12-col grid** with named lines or explicit placement: headline spans 1–9, dek 1–7, sidebar/figure 10–12. Asymmetry is the point — never symmetric 6/6.
3. **Hairlines**: 1px rules (`border-top`) to open/close sections; a double rule (3px + 1px gap + 1px) for the nameplate only.
4. **Kicker → Headline → Dek → Byline** in that order; kicker is grotesk caps + accent color.
5. **Drop cap** on the lede paragraph: `::first-letter` floated, 3-line height, accent or ink color.
6. **Pull quote**: break it out of the measure (`grid-column` straddle or negative margin), ornament via `::before` (large quotation mark or em-dash rule).
7. **Oversized numerals** for ranked items / list indices (`clamp(3rem, 10vw, 7rem)`, tabular serif).
8. **Caption + credit** under every figure, grotesk small, dimmed ink.
9. **Measure** 55–68ch for body; no full-bleed prose.

## Tokens (copy-paste)
```css
:root {
  --ink: #1a1712;
  --ink-dim: #57534a;             /* credits, captions — still ≥4.5:1 on paper */
  --paper: #faf6ee;
  --accent: #9a3b26;              /* oxblood — kickers, rules accents */
  --hairline: #d8d2c4;
  --hairline-dark: #b9b2a2;
  --serif: Georgia, "Times New Roman", serif;
  --grotesk: system-ui, "Helvetica Neue", Arial, sans-serif;
  --measure: 62ch;
  --grid-gap: clamp(1rem, 2.5vw, 2rem);
  --col: minmax(0, 1fr);
}
```

## Minimal working pattern (copy-paste)
Full article spread:
```html
<article class="spread">
  <header class="masthead">
    <span class="kicker">Field Notes — Issue 12</span>
    <h1>The last lighthouse keepers</h1>
    <p class="dek">Automation took the lamps in 1998. Three families stayed anyway — and taught us what signal means.</p>
    <div class="byline"><span>Words by Ines Halvorsen</span><span>Photographs by Tomas Reyes</span><span>14 min read</span></div>
  </header>
  <div class="body-grid">
    <p class="lede">The road ends at the water. Everything after that is rope, gulls, and the sound the lamp used to make.</p>
    <aside class="rail">
      <span class="numeral">03</span>
      <p class="rail-note">keepers remain on staff along the northern reach.</p>
    </aside>
    <p>Most coastlines automated decades ago. The lamps went dark-eyed and patient…</p>
    <blockquote class="pull">We didn't keep the light. We kept the silence around the light — there's a difference.</blockquote>
    <p>On Tuesday the supply boat comes twice if the weather files its paperwork…</p>
  </div>
  <footer class="colophon"><span>The Northern Review</span><span>Winter 2027</span></footer>
</article>
<style>
.spread { max-width: 1200px; margin: 0 auto; background: var(--paper); color: var(--ink); padding: clamp(1.5rem, 5vw, 4rem); font-family: var(--serif); }
.masthead { border-top: 4px solid var(--ink); border-bottom: 1px solid var(--hairline-dark); padding: 1.2rem 0 1.6rem; }
.kicker { font: 700 .72rem/1 var(--grotesk); letter-spacing: .22em; text-transform: uppercase; color: var(--accent); }
h1 { font-size: clamp(2.6rem, 7vw, 5.2rem); line-height: .98; letter-spacing: -0.02em; margin: .35em 0 .3em; font-weight: 400; max-width: 16ch; }
.dek { font-size: clamp(1.15rem, 2vw, 1.45rem); line-height: 1.35; color: var(--ink-dim); max-width: 52ch; font-style: italic; }
.byline { display: flex; flex-wrap: wrap; gap: 1.5rem; border-top: 1px solid var(--hairline); padding-top: .8rem; font: .78rem var(--grotesk); color: var(--ink-dim); text-transform: uppercase; letter-spacing: .08em; }
.body-grid { display: grid; grid-template-columns: repeat(12, var(--col)); gap: var(--grid-gap); padding: 2rem 0; }
.lede { grid-column: 1 / 8; font-size: 1.35rem; line-height: 1.5; }
.lede::first-letter { float: left; font-size: 3.1em; line-height: .78; padding: .06em .14em .02em 0; font-weight: 700; color: var(--accent); }
.rail { grid-column: 10 / 13; grid-row: 1 / span 2; border-left: 1px solid var(--hairline-dark); padding-left: 1.2rem; }
.numeral { display: block; font-size: clamp(3.5rem, 9vw, 6.5rem); line-height: 1; font-weight: 400; color: var(--ink); font-variant-numeric: tabular-nums; }
.rail-note { font: .85rem/1.5 var(--grotesk); color: var(--ink-dim); }
.body-grid > p:not(.lede) { grid-column: 1 / 8; max-width: var(--measure); line-height: 1.7; }
.pull { grid-column: 2 / 11; margin: 1.5rem 0; padding: 1.2rem 2rem; border: none; border-top: 3px solid var(--ink); border-bottom: 1px solid var(--ink); font-size: clamp(1.4rem, 3vw, 2rem); line-height: 1.25; font-style: italic; position: relative; }
.pull::before { content: "\201C"; position: absolute; top: -0.32em; left: .5rem; font-size: 2.4em; color: var(--accent); font-style: normal; }
.colophon { display: flex; justify-content: space-between; border-top: 4px double var(--ink); padding-top: .8rem; font: .72rem var(--grotesk); letter-spacing: .18em; text-transform: uppercase; color: var(--ink-dim); }
@media (max-width: 800px) {
  .body-grid { grid-template-columns: 1fr; }
  .lede, .body-grid > p:not(.lede), .pull, .rail { grid-column: 1 / -1; }
  .rail { border-left: none; border-top: 1px solid var(--hairline-dark); padding: 1rem 0 0; }
}
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| display serif | Georgia / Charter / Iowan | never a downloaded display face for body |
| headline clamp | 2.4–6rem, lh ≤ 1.02 | two lines max for full impact |
| dek measure | 45–58ch | italic serif, dimmed ink |
| drop cap | 2.5–3.5em float | `::first-letter`, not an image |
| pull quote | 1.3–2rem italic | ornament `::before`, one per spread |
| numeral | 3–7rem tabular | oversized indices, never body-size |
| hairline | 1px #d8d2c4 | double rule (4px double) masthead only |
| body measure | 55–68ch | non-negotiable |

## Common mistakes (✕ hard rules)
- ✕ Centered, symmetric everything — editorial asymmetry lives in the grid placement, not in chaos
- ✕ More than 2 type families or 4 total weights
- ✕ Drop caps on every paragraph (one per article, on the lede only)
- ✕ Pull quotes that duplicate adjacent paragraphs — they must stand alone
- ✕ Hairline spam (< 8px apart rules read as a form, not a magazine)
- ✕ `text-align: justify` without hyphens on narrow columns (rivers); prefer left-align
- ✕ Low-contrast "dimmed" captions below 4.5:1 — dimmer ink is still ink
- ✕ Full-bleed body text at viewport width

## Definition of done
- [ ] Kicker → headline → dek → byline order, each with distinct rank
- [ ] Asymmetric placement visible (no two zones share mirrored spans)
- [ ] Exactly one drop cap, one pull quote per spread
- [ ] Body measure ≤ 68ch; captions/credits ≥ 4.5:1
- [ ] Hairlines used to open/close sections, not as decoration filler
- [ ] Single-column collapse at < 800px with correct reading order

## Related paradigms
- `hairline-rules` — the divider vocabulary this layout leans on
- `split-screen-offset` — when one side is image, not article
- `scrollytelling` — when the article must unfold in sequence
- `type-scale` — the ramp discipline underneath every size here

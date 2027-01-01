---
name: hairline-rules
description: "Editorial hairline/divider language — 1px rules as structure, double rules, vertical rules between columns, width-limited accent rules, dashed draft rules; the detail that makes pages look designed, not templated. Use when building editorial, docs, changelog, pricing, or long-form layouts."
triggers: [hairline, divider, hr styling, 1px rule, section divider, editorial layout, double rule, column rule, section kicker]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# hairline-rules

> One-line truth: a page full of boxes looks templated; a page structured by 1px hairlines looks edited.

## When to use it
- Editorial/long-form: articles, changelogs, docs, about pages, pricing tables
- Marketing sections that need rhythm without card-shadow soup
- Technical/draft surfaces where dashed rules signal "unfinal/annotated"
- Anywhere two columns of text need separation without a visible gutter box

## When NOT to (and what to use instead)
- Dense app dashboards → `elevation-depth` (surfaces and shadows, not print rules)
- Playful/brand-loud pages → color blocks and illustration; hairlines read quiet
- Layer separation over imagery → `glass-morphism`
- Ornamental section breaks → a single oversized glyph or rule with intent, still 1px-based

## The exact recipe (ordered)
1. **One weight everywhere.** 1px (use `1px` not `0.5px` — sub-pixel blurs unpredictably). Color: `currentColor` at low alpha (`.12`–`.18`) on the text hue, never gray-on-gray on tinted paper.
2. **Horizontal rules structure the page.** `border-top` between sections, full-bleed or container-width — pick one and commit.
3. **Double rules for "chapter" moments.** `border-top: 3px double` — the classic newspaper signal for a major break or the masthead. Use once or twice per page, never per section.
4. **Vertical rules between columns.** CSS `columns` + `column-rule: 1px solid …`, or pseudo-elements for flex/grid rows. They replace a 1px border on every cell.
5. **Width-limited accent rules.** A 48–64px, 1–2px rule above a section heading (the "kicker") — the single fastest way to make a section look art-directed.
6. **Dashed rules for unfinished states.** Draft watermarks, spec annotations, placeholder sections — dashed/dotted only, never solid, so "final" and "draft" never share a signal.
7. **Rules carry the spacing, not margin soup.** Sections get `padding-block` on the container; the rule sits at the boundary. No extra wrapper divs for "dividers".

## Tokens (copy-paste)
```css
:root {
  --rule-color: color-mix(in srgb, currentColor 16%, transparent);
  --rule-color-strong: color-mix(in srgb, currentColor 32%, transparent);
  --rule-weight: 1px;
  --rule-double: 3px double var(--rule-color-strong);
  --rule-dashed: 1px dashed var(--rule-color-strong);
  --rule-accent-w: 56px;          /* kicker rule width */
  --rule-accent-weight: 2px;
  --rule-gap: clamp(2rem, 6vw, 4rem);  /* vertical rhythm between ruled sections */
}
.rule-top { border-top: var(--rule-weight) solid var(--rule-color); }
.rule-double { border-top: var(--rule-double); }
.rule-dashed { border-top: var(--rule-dashed); }
.cols { columns: 2; column-gap: 2.5rem; column-rule: var(--rule-weight) solid var(--rule-color); }
.kicker { display: flex; align-items: center; gap: .75rem; font-size: .72rem;
  letter-spacing: .12em; text-transform: uppercase; opacity: .75; }
.kicker::before { content: ""; width: var(--rule-accent-w); height: var(--rule-accent-weight);
  background: currentColor; opacity: .85; }
```

## Minimal working pattern (copy-paste)
```html
<main class="page">
  <header class="masthead">
    <span class="wordmark">The Ledger</span>
    <span class="issue">No. 014</span>
  </header>

  <section class="block rule-double">
    <p class="kicker">Analysis</p>
    <h1>Margins are a feature.</h1>
    <p>Double rule above = the one major break on the page.</p>
  </section>

  <section class="block rule-top two-col">
    <div>
      <p class="kicker">Field notes</p>
      <p>Vertical rule separates the columns without a boxed gutter.</p>
    </div>
    <div class="draft">
      <p>Dashed rule marks this block as provisional.</p>
    </div>
  </section>
</main>
<style>
.page { max-width: 72ch; margin-inline: auto; padding: 2rem 1.25rem;
  font-family: Georgia, 'Times New Roman', serif; line-height: 1.6; }
.masthead { display: flex; justify-content: space-between; padding-bottom: .75rem;
  border-bottom: var(--rule-double); font-variant-numeric: tabular-nums; }
.block { padding-block: var(--rule-gap); }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 2.5rem; position: relative; }
.two-col::before { content: ""; position: absolute; inset-block: 0; left: 50%;
  width: var(--rule-weight); background: var(--rule-color); }
.draft { border: var(--rule-dashed); padding: 1rem; border-radius: 4px; }
.draft p { margin: 0; }
@media (max-width: 640px) {
  .two-col { grid-template-columns: 1fr; }
  .two-col::before { display: none; }  /* stack; rule has no meaning vertical */
}
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| weight | 1px only | 2px for the kicker accent; double = 3px total |
| color alpha | .12–.18 (quiet) / .3–.35 (strong) | derive from text hue, not gray |
| double rule frequency | ≤ 2 per page | masthead + one chapter break |
| kicker accent width | 40–72px | shorter than the text it labels |
| column-rule gap | 1.5rem–3rem | rule centers in the gap automatically |
| dashed usage | drafts/annotations only | never decorative on final pages |
| section padding | `clamp(2rem, 6vw, 4rem)` | rule sits AT the boundary |

## Common mistakes (✕ hard rules)
- ✕ Mixing rule colors (warm gray here, cool gray there) — one `--rule-color` derived from text
- ✕ Double rules on every section (visual barcode; reserve for ≤ 2 per page)
- ✕ Sub-pixel borders (`0.5px`) that vanish or smear on non-integer DPRs
- ✕ Rules as drop-in `<hr>` with default browser margins/borders unstyled
- ✕ Vertical rules via 1px-wide background divs inside flex gaps (breaks on wrap) — use pseudo-element or `column-rule`
- ✕ Dashed rules used decoratively on final pages (semiotic collision with "draft")
- ✕ Accent kicker rule wider than its heading text (reads like an underline, not a kicker)

## Definition of done
- [ ] All rules derive from one `--rule-color` (currentColor mix), one weight
- [ ] Horizontal rules sit at section boundaries via padding, not spacer divs
- [ ] Double rule used ≤ 2×; dashed only for provisional content
- [ ] Vertical rules via `column-rule` or pseudo-element; removed/stacked under 640px
- [ ] Kicker accent rule 40–72px, shorter than its label, vertically centered
- [ ] Rules visible in both color schemes (check alpha on dark paper)
- [ ] Page reads as structured with rules alone — shadows would add nothing

## Related paradigms
- `elevation-depth` — the app-UI counterpart; pick rules OR shadows, not both
- `motion-tokens` — kicker rules fade/scale-in on reveal with `--dur-slow`
- `icon-systems` — hairline 1px strokes harmonize with 1.5–2px icon strokes
- `glass-morphism` — never hairline-on-glass; blur already edges the panel

---
name: scan-patterns
description: "Eye-tracking scan patterns — F-pattern, Z-pattern, inverted pyramid, Gutenberg diagram. WHERE the eye goes and what must be placed there: logo top-left, CTA top-right, key content along the F/Z lines, short headlines. Use when laying out any page and placing CTAs, headlines, proof and navigation — choose by content density and page goal."
triggers: [f-pattern, z-pattern, scan pattern, gutenberg diagram, eye tracking, visual hierarchy, inverted pyramid, cta placement]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# scan-patterns

> One-line truth: users don't read pages, they scan them — your layout either plants signposts on the scan path or watches its CTAs go unseen.

## When to use it
- ANY page layout decision: where the logo, CTA, headline, proof, and nav go
- Auditing underperforming pages (is the key action on the terminal area of the scan?)
- Choosing headline length and subhead placement
- Pairing with `landing-funnel` (section order) and `bento-grid` (tile priority)

## When NOT to (and what to use instead)
- Long-form narrative with an intended linear reading order → `scrollytelling` (chapters, not scan paths)
- Data-dense tables/dashboards → grid semantics and scent-of-information columns, not F/Z folklore
- Mobile-first single-column feeds → pattern applies loosely; scroll order IS the hierarchy
- If you haven't defined the ONE action per page → do that first (`landing-funnel`), then place it

## The exact recipe (ordered)
1. **Name the page's single goal.** Scan pattern choice is downstream of intent.
2. **Pick the pattern by content type:**
   - **Z-pattern** — simple, visual, sparse pages (hero + single CTA, billboards). Eye: top-left → top-right → diagonal → bottom-left → bottom-right.
   - **F-pattern** — text/content-dense pages (articles, docs, SERP-like listings). Two horizontal sweeps then a vertical drop on the left rail.
   - **Inverted pyramid** — editorial/news and every headline: conclusion first, details descending. Answers "so what?" in line one.
   - **Gutenberg diagram** — even/quadrant layouts (forms, posters): strong fallow area bottom-right is where CTAs die — put the terminal action top-right or bottom-center, never bottom-right alone.
3. **Place anchors:** logo top-left (start of both F and Z), primary CTA top-right (end of the first sweep), headline/subhead on the first horizontal bar, proof on the diagonal (Z) or second bar (F).
4. **Left rail is sacred** in F-layouts: first words of every headline/bullet/link carry the information — scannable initials ("Auto-recon · Audit trail · Live board"), not "we offer a comprehensive suite of…".
5. **Headlines ≤ 2 lines**; subheads ≤ 12 words. The scan reads shapes, not sentences.
6. **Z-diagram layout**: logo TL → CTA TR → hero visual/diagonal band → CTA BR. The diagonal must contain the product/proof, never dead space.
7. **Test**: squint test (blurred page should show the CTA as a high-contrast blob) + 5-second test with a human.

## Tokens (copy-paste)
```css
:root {
  --scan-ink: #111827;        /* headlines — 16.8:1 on #fff */
  --scan-dim: #4b5563;        /* body — 7.5:1 on #fff */
  --scan-accent: #b91c1c;     /* anchor/CTA — 6.5:1 on #fff */
  --scan-max: 72ch;           /* measure for F-pattern body */
  --scan-rail: 26ch;          /* left-rail label width */
}
```

## Annotated diagram (inline SVG)
```html
<svg viewBox="0 0 720 420" role="img" aria-label="Z-pattern scan path over a landing hero">
  <rect x="10" y="10" width="700" height="400" rx="14" fill="#f8fafc" stroke="#cbd5e1"/>
  <!-- scan path -->
  <polyline points="80,70 640,70 80,340 640,340" fill="none" stroke="#b91c1c" stroke-width="4" stroke-dasharray="10 8" opacity="0.85"/>
  <!-- anchors -->
  <circle cx="80" cy="70" r="14" fill="#111827"/><text x="80" y="75" fill="#fff" font-size="12" text-anchor="middle" font-family="monospace">1</text>
  <circle cx="640" cy="70" r="14" fill="#111827"/><text x="640" y="75" fill="#fff" font-size="12" text-anchor="middle" font-family="monospace">2</text>
  <circle cx="80" cy="340" r="14" fill="#111827"/><text x="80" y="345" fill="#fff" font-size="12" text-anchor="middle" font-family="monospace">3</text>
  <circle cx="640" cy="340" r="14" fill="#b91c1c"/><text x="640" y="345" fill="#fff" font-size="12" text-anchor="middle" font-family="monospace">4</text>
  <!-- labels -->
  <text x="80" y="40" font-size="13" font-family="monospace" fill="#111827">LOGO / identity</text>
  <text x="640" y="40" font-size="13" text-anchor="end" font-family="monospace" fill="#111827">CTA #1 (ghost ok)</text>
  <text x="80" y="378" font-size="13" font-family="monospace" fill="#111827">3: headline + subhead hook</text>
  <text x="640" y="378" font-size="13" text-anchor="end" font-family="monospace" fill="#b91c1c">4: TERMINAL CTA</text>
</svg>
```
For an F-pattern, redraw the polyline as two horizontal bars (y=70 and y=170) plus a vertical drop at x=80 from y=70 to y=340 — the left rail must carry the information-dense first words.

## Minimal working pattern (copy-paste)
```html
<header class="z-hero"><!-- Z-pattern: simple visual page -->
  <nav class="row"><span class="logo">Northwind</span>
    <a class="btn" href="#signup">Start trial</a></nav>
  <div class="diag">
    <h1>Close the books in one hour.</h1>
    <p>Nightly auto-recon. Audit-ready. Live for the board.</p>
  </div>
  <div class="row end"><span class="proof">12,400 teams close with Northwind</span>
    <a class="btn solid" href="#signup">Start free trial</a></div>
</header>
<style>
.z-hero { display: flex; flex-direction: column; justify-content: space-between; min-height: 100svh;
  padding: 1.25rem 2rem; font-family: system-ui, sans-serif; background: #fff; color: var(--scan-ink); }
.row { display: flex; justify-content: space-between; align-items: center; }
.logo { font-weight: 800; letter-spacing: -0.02em; }
.diag { max-width: var(--scan-max); align-self: flex-start; margin-top: 12vh; padding-left: 4vw; }
.diag h1 { font-size: clamp(2.4rem, 6.5vw, 4.2rem); letter-spacing: -0.03em; line-height: 1.02; margin: 0; }
.diag p { color: var(--scan-dim); font-size: 1.1rem; }
.btn { color: var(--scan-accent); border: 2px solid var(--scan-accent); padding: 0.6rem 1.2rem; border-radius: 999px; text-decoration: none; font-weight: 700; }
.btn.solid { background: var(--scan-accent); color: #fff; }
.proof { color: var(--scan-dim); font-size: 0.9rem; }
</style>
```
F-pattern page skeleton (content-dense):
```html
<main class="f-page">
  <h1>Ledger reconciliation, line by line.</h1>   <!-- bar 1 -->
  <p class="lede">Matched nightly across 40+ banks…</p>
  <h2>Auto-recon</h2><p>…</p>                        <!-- bar 2, left-weighted -->
  <h2>Audit trail</h2><p>…</p>                        <!-- left rail drop -->
  <h2>Live board view</h2><p>…</p>
</main>
<style>
.f-page { max-width: var(--scan-max); margin: 0 auto; padding: 2rem 1.25rem; }
.f-page h1, .f-page h2 { letter-spacing: -0.02em; }
.f-page h2 { border-bottom: 1px solid #e5e7eb; padding-bottom: 0.3rem; }
.lede { color: var(--scan-dim); font-size: 1.15rem; }
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| headline lines | ≤ 2 | the F/Z reads shape, not prose |
| subhead length | ≤ 12 words | one mechanism, one clause if possible |
| Z diagonal | must carry product/proof | empty diagonal = dead page |
| F left-rail label | ≤ 26ch, info-first words | verb/outcome first, no filler |
| Gutenberg bottom-right | never the sole CTA | it's the fallow quadrant |
| measure (F body) | 60–75ch | beyond → the F collapses |
| squint blob contrast | CTA ≥ 3:1 vs surround | 1-second findable test |

## Common mistakes (✕ hard rules)
- ✕ CTA only in the bottom-right fallow quadrant of a Gutenberg layout (place top-right or bottom-center)
- ✕ Centered body copy on a long content page (kills the left rail the F depends on)
- ✕ Headlines longer than two lines ("The scan never reaches line three")
- ✕ Z-pattern applied to a text-dense article (use F; Z smears across paragraphs)
- ✕ F-pattern applied to a sparse hero (two empty bars, no hook)
- ✕ Logo bottom-left or centered on a nav (start of scan is top-left — always)
- ✕ Left-rail bullets starting with filler words ("Our…", "We…", "The…" — lead with the outcome)
- ✕ Proof/CTA clustered in the same sweep position (compete; separate bars/sweeps)

## Definition of done
- [ ] Pattern choice justified by content type (Z = sparse/visual, F = dense, inverted pyramid = editorial)
- [ ] Logo top-left; primary CTA top-right AND terminal CTA on the scan path
- [ ] Squint test passes: CTA visible as a high-contrast blob at 1s
- [ ] Headlines ≤ 2 lines; subheads ≤ 12 words; left rail leads with outcome words
- [ ] 5-second test with a human: they can say what the page wants them to do
- [ ] Contrast ≥ 4.5:1 for all scanned text (CTA ≥ 3:1 against surround)

## Related paradigms
- `landing-funnel` — section ORDER; scan-patterns decide placement INSIDE sections
- `bento-grid` — tile priority maps to the Z hero tile (top-left) → CTA tile (bottom-right)
- `editorial-mag` — inverted pyramid is the editorial application of these rules
- `stacking-cards` — cards on a left-weighted rail read naturally in F-flow

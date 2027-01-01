---
name: responsive-container-queries
description: "Container queries (@container) vs media queries — when to choose which; container-type: inline-size; component-local breakpoints; container query units (cqw/cqi); respond without viewport knowledge; fallback strategy. Use when a component must adapt to its container, not the viewport: cards in sidebars vs grids, design-system components."
triggers: ["container query", "@container", "container-type", "cqw", "cqi", "component breakpoint", "container queries", "inline-size", "component responsive"]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# responsive-container-queries

> One-line truth: media queries ask "how wide is the screen?" — container queries ask "how wide is the hole I am dropped into?", which is the only question a component actually cares about.

## When to use it
- Reusable components (cards, teasers, media objects, stat blocks) that live in sidebars, grids, modals, and full-width — same component, different widths
- Design systems where the author of the component must not know the page it lands on
- Any time you reach for a component-specific viewport breakpoint (`@media 1100px` to fix a card) — that is the smell

## When NOT to (and what to use instead)
- Page-level concerns (nav collapse, page grid, sidebar visibility) → media queries; containers can't see the viewport
- One-off layouts used once → media queries are simpler and fine
- Snapping between two whole page themes at a breakpoint → media queries / `data-theme`
- Container units for body copy sizing without `cqi` fallback thought — check contrast and min sizes

## @container vs @media — choose by question
| concern | @media | @container |
|---|---|---|
| Page structure, nav, global grid | yes | no |
| Component internals (card, media object) | no | yes |
| "Sidebar layout vs full-width layout" of one component | no | yes |
| Print styles, reduced motion | yes | no |
| Theming/brand by viewport | yes | no |
| Component reused across unknown contexts | no | yes |

## The exact recipe (ordered)
1. **Name the component's job** — the container query only styles internals, never the wrapper's own width (that's circular).
2. **Declare the containment context** on the parent: `container-type: inline-size` (width only — preserves height auto). Use `size` only if you truly need both axes.
3. **Optional name** for nested/ambiguous contexts: `container-name: card` → `@container card (min-width: 480px)`.
4. **Default = narrow layout.** Write mobile/stacked first, then add `@container (min-width: …)` enhancements. Never the reverse.
5. **Breakpoints from content, not devices**: find the width where the content actually breaks (measure where the flex row gets cramped), not 768/1024 dogma.
6. **Container units** (`cqw`, `cqi`, `cqmin`) for fluid internals: e.g. headline `font-size: clamp(1.25rem, 8cqi, 2.5rem)` — scales with the container, not the viewport.
7. **Fallback strategy**: `@supports not (container-type: inline-size)` → single-column default (it already is, if you did step 4). No duplicate layout code needed.
8. **Don't nest conflicting containment** without names — inner `inline-size` containers shadow outer ones for unnamed queries.

## Tokens (copy-paste)
```css
:root {
  --card-gap: 1rem;
  --card-pad: clamp(1rem, 5cqi, 1.75rem);  /* cqi where supported; clamp guards floor */
  --card-radius: 14px;
  --card-ink: #1d1a16;
  --card-bg: #ffffff;
  --card-line: #ddd6c9;
  --accent: #205b40;
  --cq-sm: 420px;   /* stacked → horizontal media row */
  --cq-md: 620px;   /* horizontal row → roomy with meta column */
}
```

## Minimal working pattern (copy-paste)
Card that reflows at 2 container widths (420px / 620px), works standalone:
```html
<div class="slot slot-wide">
  <article class="card">
    <svg class="card-art" viewBox="0 0 400 240" role="img" aria-label="Terraced hills at dawn">
      <rect width="400" height="240" fill="#dfe9dd"/>
      <path d="M0 180 L120 90 L230 160 L320 70 L400 150 V240 H0 Z" fill="#205b40"/>
      <circle cx="330" cy="46" r="22" fill="#e0a458"/>
    </svg>
    <div class="card-body">
      <span class="card-kicker">Field Study</span>
      <h3>Terraces that remember water</h3>
      <p>Six generations of dry-stone terracing, mapped one wall at a time.</p>
      <span class="card-meta">12 min read · Surveying</span>
    </div>
  </article>
</div>
<style>
.slot { container-type: inline-size; container-name: card; margin: 1.5rem auto; border: 1px dashed #b9b2a2; padding: 1rem; }
.slot-wide { max-width: 860px; } .slot-narrow { max-width: 380px; } /* same card, two holes */
.card { background: var(--card-bg); color: var(--card-ink); border: 1px solid var(--card-line); border-radius: var(--card-radius); overflow: hidden; display: grid; }
.card-art { width: 100%; height: auto; display: block; }
.card-body { padding: var(--card-pad); display: grid; gap: .45rem; align-content: start; }
.card-kicker { font: 700 .68rem system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: var(--accent); }
.card h3 { margin: 0; font: 400 clamp(1.15rem, 6cqi, 1.6rem)/1.15 Georgia, serif; }
.card p { margin: 0; line-height: 1.55; color: #3d3830; }
.card-meta { font: .78rem system-ui, sans-serif; color: #57534a; }
@container card (min-width: 420px) {
  .card { grid-template-columns: 38% 1fr; align-items: stretch; }
  .card-art { height: 100%; object-fit: cover; }
}
@container card (min-width: 620px) {
  .card { grid-template-columns: 46% 1fr; }
  .card-body { padding: clamp(1.25rem, 4cqi, 2rem); gap: .6rem; }
  .card h3 { max-width: 22ch; }
}
@supports not (container-type: inline-size) {
  .card { grid-template-columns: 1fr; } /* narrow default — already the base */
}
</style>
```
Duplicate the `.slot` with `class="slot slot-narrow"` to see the stacked variant — same markup, no media query.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| container-type | `inline-size` | `size` only for both-axis needs; `normal` dissolves it |
| query bp | content-driven, ~360–700px | not device widths |
| cqw / cqi | 1–100 (of container width) | cqi = inline size axis; prefer cqi |
| clamp() with cqi | min ≥ 1rem body / 1.15rem headings | floor keeps type legal |
| @supports fallback | single-column base | free if mobile-first |
| nesting | name inner containers | unnamed inner shadows outer |
| browser support | all modern (2023+) | `@supports` guard covers the rest |

## Common mistakes (✕ hard rules)
- ✕ Styling the container element itself from its own `@container` query (circular — it never matches)
- ✕ Forgetting `container-type` and wondering why `@container` never fires
- ✕ Using container units with no `clamp()` floor — type collapses to unreadable in tiny containers
- ✕ Mixing `@media` and `@container` for the same component seam (two sources of truth; pick one per concern)
- ✕ Viewport units (`vw`) inside a container-driven component — leaks viewport knowledge back in
- ✕ Querying `size` containment when only width matters — it zeroes implicit height and breaks auto layout
- ✕ Relying on container queries for reduced-motion/print — those stay `@media`

## Definition of done
- [ ] Component renders correctly in narrow AND wide containers with zero media queries for internals
- [ ] `container-type: inline-size` on the slot; `container-name` if any nesting exists
- [ ] Breakpoints derived from content failure widths, documented in a comment
- [ ] `@supports not (container-type: inline-size)` path present and verified
- [ ] All cqi/cqw sizing clamped — min font ≥ 1rem (body) / ≥ 4.5:1 contrast everywhere
- [ ] Page-level layout still owned by media queries; no overlap of responsibilities

## Related paradigms
- `type-scale` — pair with cqi-driven clamps for fluid component type
- `bento-grid` — grid cells are natural container contexts
- `spacing-density` — component spacing tokens compose cleanly with cq-driven layouts
- `editorial-mag` — grid placement stays media-query territory; component internals go cq

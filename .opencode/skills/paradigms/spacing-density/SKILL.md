---
name: spacing-density
description: "4px/8px base-grid spacing systems with geometric ramps and density modes — ship comfortable/compact [data-density] attribute variants, rem-based gaps, and button size rules. Use when a design needs consistent padding, gaps, density switching, or a spacing token ramp: space tokens, gap, padding, data-density."
triggers: [spacing scale, spacing tokens, 8px grid, 4px grid, density mode, compact ui, comfortable spacing, data-density, gap tokens, component density]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# spacing-density

> One-line truth: every gap, pad, and margin must come from ONE grid (4px or 8px) — no 13px, no 22px, no "it looked right".

## When to use it
- Any product UI that needs repeatable rhythm across components
- Apps with user-toggleable density (data-heavy pro tools vs. reading surfaces)
- Replacing ad-hoc padding with a ramp tokens can be linted against

## When NOT to (and what to use instead)
- Editorial/magazine layouts where whitespace is the composition → `editorial-layout` (spacing as art direction, not system)
- Portfolio/brand microsites with bespoke per-section spacing → `organic-layout`
- One-off landing hero with three elements → a single `--space` scale is overkill; still use the grid, skip the tokens file

## The exact recipe (ordered)
1. **Pick the base unit**: 4px (0.25rem) for dense product UI, 8px (0.5rem) for marketing/content. Never both in one project.
2. **Build the ramp**: geometric (×2: 4, 8, 16, 32, 64) for drama, or linear (4, 8, 12, 16, 24, 32…) for calm density. Linear wins for app UI.
3. **Define density modes** as `[data-density]` on a root element — same token names, different values. Components never know which mode is active.
4. **rem-based gaps**: `gap: var(--space-4)` — scales with user font-size for free.
5. **Padding formula**: `padding: var(--space-2) var(--space-4)` — vertical tighter than horizontal (text scans horizontally).
6. **Component sizes from the ramp**: buttons/inputs ship xs/sm/md/lg heights tied to the grid, never freehand.
7. **Test both densities** — compact mode must not clip text or shrink touch targets below 44px (see `contrast-accessibility`).

## Tokens (copy-paste)
```css
:root {
  --space-0: 0;
  --space-1: 0.25rem;  /* 4px  */
  --space-2: 0.5rem;   /* 8px  */
  --space-3: 0.75rem;  /* 12px */
  --space-4: 1rem;     /* 16px */
  --space-5: 1.5rem;   /* 24px */
  --space-6: 2rem;     /* 32px */
  --space-7: 3rem;     /* 48px */
  --space-8: 4rem;     /* 64px */
  --space-9: 6rem;     /* 96px */
  /* padding formula helpers */
  --pad-control-y: var(--space-2);
  --pad-control-x: var(--space-4);
  --pad-card: var(--space-5);
}
/* Comfortable default is :root; compact is opt-in */
[data-density="compact"] {
  --space-1: 0.125rem; /* 2px  */
  --space-2: 0.375rem; /* 6px  */
  --space-3: 0.5rem;   /* 8px  */
  --space-4: 0.75rem;  /* 12px */
  --space-5: 1rem;     /* 16px */
  --space-6: 1.5rem;   /* 24px */
  --space-7: 2rem;     /* 32px */
  --space-8: 3rem;     /* 48px */
  --space-9: 4rem;     /* 64px */
  --pad-control-y: var(--space-2);
  --pad-control-x: var(--space-3);
  --pad-card: var(--space-4);
}
```

## Minimal working pattern (copy-paste)
```html
<body data-density="compact">
  <header class="bar">
    <span class="wordmark">Axiom</span>
    <nav class="actions">
      <button class="btn btn-sm">Export</button>
      <button class="btn btn-md btn-primary">Deploy</button>
    </nav>
  </header>
  <main class="card">
    <h2>Grid discipline</h2>
    <p>Every gap below is a multiple of 4px in compact mode, 8px in comfortable.</p>
  </main>
</body>
<style>
.bar { display: flex; justify-content: space-between; align-items: center;
  gap: var(--space-4); padding: var(--pad-control-y) var(--pad-control-x);
  border-bottom: 1px solid #e2e2e6; }
.actions { display: flex; gap: var(--space-3); }
.card { max-width: var(--space-9); margin: var(--space-6) auto; padding: var(--pad-card);
  border: 1px solid #e2e2e6; border-radius: 12px; display: grid; gap: var(--space-3); }
.card h2, .card p { margin: 0; }
.btn { border: 1px solid #c9c9cf; background: #fff; border-radius: 8px;
  font-weight: 600; cursor: pointer; padding: var(--pad-control-y) var(--pad-control-x); }
.btn-xs { font-size: .75rem; min-height: 24px; padding: var(--space-1) var(--space-2); }
.btn-sm { font-size: .8125rem; min-height: 32px; }
.btn-md { font-size: .875rem; min-height: 40px; }
.btn-lg { font-size: 1rem;   min-height: 48px; padding: var(--space-3) var(--space-5); }
.btn-primary { background: #1c1c1e; color: #fff; border-color: #1c1c1e; }
:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
</style>
```

## Density modes
Ship `comfortable` (default) and `compact` on `[data-density]`. Rules:
- Compact = tighter ramp only. It NEVER drops below 4px grid, never shrinks type below 13px, never shrinks touch targets below 44px on coarse pointers.
- Toggle via `localStorage` + attribute on `<html>`; SSR must render the stored mode to avoid density flash.
- Expose at most 2–3 modes. Four densities = nobody tests the fourth.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| base unit | 4px (UI) / 8px (marketing) | pick one per project |
| ramp | linear 4→96px, 7–9 steps | skip unused steps |
| control padding-y | .375–.75rem | always < padding-x |
| card padding | 1–1.5rem (compact 0.75–1rem) | scale with density |
| gap | rem everywhere | inherits root font-size |
| button heights | 24 / 32 / 40 / 48px (xs/sm/md/lg) | lg ≥ 44px touch |
| icon–label gap | .375–.5rem | tighter than text gap |
| section rhythm | space-7 → space-9 | marketing 64–96px |

## Common mistakes (✕ hard rules)
- ✕ One-off values (13px, 18px, 27px) anywhere — every value must map to a `--space-*` token
- ✕ Mixing 4px and 8px grids in the same codebase
- ✕ px for gaps/padding in app UI — use rem so zoom/user font-size works
- ✕ Compact mode implemented as `transform: scale()` or a zoom hack (blurry, breaks focus rings)
- ✕ Padding-x equal to or less than padding-y on text buttons (cramped, shouts "unfinished")
- ✕ Density toggle that changes layout width, not just spacing (mode switch must be invisible to structure)
- ✕ Buttons below 44px touch height on `pointer: coarse` — density never overrides a11y
- ✕ Tokens duplicated per component instead of consumed from the root ramp

## Definition of done
- [ ] Single base unit; zero off-grid literal values (grep for `px` in gap/padding)
- [ ] `[data-density]` block present; both modes screenshot-tested
- [ ] All gaps/pads reference `--space-*` tokens
- [ ] Buttons xs/sm/md/lg all defined; `pointer: coarse` enforces ≥ 44px targets
- [ ] Root font-size respected — layout survives 200% zoom
- [ ] Density choice persists (localStorage) with no SSR flash
- [ ] Related: `spacing-density` rhythm matches `type-scale` leading unit

## Related paradigms
- `type-scale` — vertical rhythm shares the 1.6 unit with the spacing ramp
- `contrast-accessibility` — compact density must not shrink touch targets
- `bento-grid` — grid gaps come from this ramp
- `material-you-tonal` — Material's density guidance maps onto the same attribute pattern

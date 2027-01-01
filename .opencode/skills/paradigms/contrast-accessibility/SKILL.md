---
name: contrast-accessibility
description: "Contrast and accessibility beyond the AA checkbox — focus-visible rings (never remove outline without replacement), 4.5:1 body / 3:1 large text ratios, APCA, 44px touch targets, reduced motion, color-not-alone rule, and DevTools contrast testing. Use when auditing or building accessible UI: focus-visible, outline, touch target, reduced motion, contrast ratio, aria."
triggers: [contrast ratio, focus-visible, outline, touch target 44px, prefers-reduced-motion, color not alone, wcag aa, apca, accessibility audit, accessible color pairs]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# contrast-accessibility

> One-line truth: accessibility is the floor, not the ceiling — if the focus ring is invisible or the button is 30px tall, the design is broken, not the user.

## When to use it
- Every interactive UI — this skill is a checklist you apply, not a phase at the end
- Design-system token reviews: verifying `--text-muted`, borders, focus colors in both themes
- Audits: pre-launch, or after any color change

## When NOT to (and what to use instead)
- There is no "don't" — but don't gold-plate into WCAG AAA for body copy unless legally required (target AAA for large text and focus states; ship AA everywhere)
- Purely decorative imagery with no text → contrast rules don't apply; but provide `alt=""` and move on
- Motion questions specifically → pair with `scroll-motion` reduced-motion patterns

## The exact recipe (ordered)
1. **Text contrast**: ≥ 4.5:1 normal text, ≥ 3:1 large text (≥ 24px, or ≥ 18.66px bold). Icons that carry meaning: ≥ 3:1 against adjacent.
2. **Focus-visible, never bare `outline: none`**. Ring: ≥ 2px, ≥ 3:1 against adjacent colors, offset 2px, `border-radius` aware.
3. **44×44px touch targets** on `pointer: coarse` — padding counts; the visual can be smaller, the hit area cannot.
4. **Reduced motion**: `@media (prefers-reduced-motion: reduce)` kills transforms/animations; content still readable.
5. **Color is never the only signal**: required fields, error states, chart series, links — pair hue with icon/label/underline/shape.
6. **Test, don't eyeball**: DevTools contrast picker, APCA calculator, one screen reader pass (NVDA/VoiceOver).
7. **Zoom to 200%** and reflow — nothing clipped, no horizontal scroll at 320px.

## Tokens (copy-paste)
```css
:root {
  --focus-ring: 0 0 0 2px var(--bg, #fff), 0 0 0 4px #2563eb; /* 2px offset ring via double shadow */
  --focus-ring-strong: 0 0 0 2px var(--bg, #fff), 0 0 0 5px #1d4ed8;
  --focus-radius: 6px;
  /* good pairs — body text */
  --on-bg: #1c1c1e;            /* on #ffffff → 16.1:1 */
  --on-bg-muted: #4b4b52;      /* on #ffffff → 8.9:1  */
  --on-surface-accent: #ffffff; /* on #1d4ed8 → 8.6:1  */
}
:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; border-radius: var(--focus-radius); }
:focus:not(:focus-visible) { outline: none; } /* mouse users keep clean UI; keyboard gets the ring */
@media (pointer: coarse) {
  .btn, a.btn, [role="button"] { min-height: 44px; min-width: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
@media (prefers-contrast: more) {
  :root { --on-bg-muted: #2a2a2e; } /* muted text goes full-contrast */
}
```

## Minimal working pattern (copy-paste)
```html
<form class="demo" novalidate>
  <label for="email">Email <span aria-hidden="true">*</span>
    <span class="req">(required)</span></label>
  <input id="email" name="email" type="email" required aria-describedby="email-hint">
  <p id="email-hint" class="hint"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor"/></svg> We never share it.</p>
  <p class="error" role="alert" hidden><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1 13 13H1Z" fill="currentColor"/></svg> Enter a valid email address.</p>
  <button type="submit" class="btn">Subscribe</button>
</form>
<style>
.demo { display: grid; gap: .75rem; max-width: 380px; }
.demo label { font-weight: 600; display: flex; gap: .35rem; align-items: baseline; }
.req { font-weight: 400; color: #4b4b52; font-size: .8125rem; }
.demo input { padding: .6rem .75rem; border: 1px solid #6b6b73; border-radius: 8px; font-size: 1rem; }
.demo input[aria-invalid="true"] { border: 2px solid #b91c1c; }
.hint { color: #4b4b52; font-size: .8125rem; margin: 0; display: flex; gap: .35rem; align-items: center; }
.error { color: #b91c1c; font-weight: 600; display: flex; gap: .4rem; align-items: center; margin: 0; }
.btn { background: #1d4ed8; color: #fff; border: 0; border-radius: 8px; padding: .75rem 1.25rem;
  font-size: 1rem; font-weight: 600; cursor: pointer; min-height: 44px; }
.btn:hover { background: #1e40af; }
.btn:focus-visible { outline: 2px solid #fff; box-shadow: var(--focus-ring); }
</style>
```

## Good / bad pairs (on #ffffff unless noted)
| Use | Token | Ratio | Verdict |
|---|---|---|---|
| Body text | #1c1c1e | 16.1:1 | AAA |
| Muted text | #4b4b52 | 8.9:1 | AAA |
| Muted text (large) | #6b6b73 | 5.3:1 | AA passes; don't go lighter |
| #767676 on white | — | 4.5:1 | AA floor — no margin, avoid for new work |
| #949494 on white | — | 3.0:1 | Large text ONLY |
| #b0b0b0 on white | — | 2.2:1 | ✕ fails everything — decorative only |
| White on #1d4ed8 | — | 8.6:1 | AAA buttons |
| White on #2563eb | — | 5.2:1 | AA buttons |
| #b91c1c on white | error text | 5.9:1 | AA errors |
| #15803d on white | success text | 4.6:1 | AA — pair with icon anyway |
| Focus #2563eb on white | — | 4.6:1 | ≥3:1 non-text focus ✓ |

## Testing workflow
1. DevTools → inspect element → color picker → contrast ratio line (works on text and on solid borders).
2. For gradients/images behind text: sample the worst-case pixel region, compute ratio manually or with a picker tool.
3. APCA: paste fg/bg hex into apcacontrast.com — aim Lc 75+ body, Lc 60 minimum, Lc 45 large text.
4. Keyboard: Tab through the page; every stop shows the ring; Esc closes overlays; no trap.
5. Screen reader: NVDA + Firefox (Windows) or VoiceOver + Safari (macOS) — one primary flow, listening for unlabeled controls.
6. 200% zoom at 1280px-wide window, then 320px reflow: watch for horizontal scroll.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| body contrast | ≥ 4.5:1 (7:1 AAA) | DevTools: element → color picker → ratio |
| large text contrast | ≥ 3:1 | ≥ 24px, or ≥ 18.66px bold |
| non-text contrast (icons/rings/borders) | ≥ 3:1 | wcag 1.4.11 |
| APCA | Lc 75 body / Lc 60 min | stricter on dark; check apcacontrast.com |
| touch target | ≥ 44×44px coarse pointer | padding counts toward size |
| focus ring | ≥ 2px, ≥ 3:1, offset ≥ 2px | double-shadow trick for radius |
| link affordance | underline or 3:1 + other cue | hue alone fails colorblind users |
| zoom/reflow | 200% zoom, 320px width | WCAG 1.4.4 / 1.4.10 |

## Common mistakes (✕ hard rules)
- ✕ `outline: none` with no replacement (or replacement below 3:1 / thinner than 2px)
- ✕ Placeholder-as-label (placeholders fail 4.5:1 almost universally and vanish on input)
- ✕ Red/green as the only error/success signal (8% of men can't distinguish them)
- ✕ `pointer: fine` styles shipped to touch devices (32px targets on phones)
- ✕ Ghost buttons (transparent bg, colored text) without ≥ 4.5:1 text and a ≥ 3:1 boundary
- ✕ Animating opacity/transform without `prefers-reduced-motion` gate
- ✕ Testing contrast with the screenshot, not the element (gradients/images lie)
- ✕ `aria-label` on a div to fake a button — use a real `<button>`
- ✕ Focus ring suppressed because it "clashes with the design" — redesign the ring, never delete it

## Definition of done
- [ ] All text ≥ 4.5:1 (or ≥ 3:1 large) verified in BOTH themes with a contrast tool
- [ ] `:focus-visible` ring on every interactive element; `:focus:not(:focus-visible)` clean
- [ ] Touch targets ≥ 44px on coarse pointers
- [ ] `prefers-reduced-motion` block present and tested
- [ ] No hue-only signals (errors/links/charts have icon/label/shape backup)
- [ ] 200% zoom + 320px reflow: no clipped content, no h-scroll
- [ ] One keyboard-only pass (Tab/Shift-Tab/Enter/Esc) recorded without traps
- [ ] One screen-reader smoke test (NVDA or VoiceOver) on the primary flow

## Related paradigms
- `color-dark-mode` — muted ramp midpoints fail in one theme first; check both
- `type-scale` — caption sizes are where small-text contrast dies
- `spacing-density` — compact density must not shrink touch targets
- `form-design` — labels, errors, hints; this skill is its enforcement arm

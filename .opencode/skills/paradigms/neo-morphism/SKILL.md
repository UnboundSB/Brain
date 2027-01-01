---
name: neo-morphism
description: "Neumorphism — extruded same-color surfaces via paired light/dark shadows for toggles, buttons and cards. Use when a design calls for soft, tactile, pressed-into-the-surface UI: settings panels, soft controls, toggles."
triggers: [neumorphism, neo-morphism, soft ui, neumorphic, extruded ui, soft shadows, pressed button, inset shadow toggle]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# neo-morphism

> One-line truth: neumorphism only works when the element fill is the SAME color as its background — paired light/dark shadows extrude it, and the moment you cheat the fill, the illusion collapses.

## When to use it
- Toggles, buttons, cards, sliders on a uniform, single-hue surface (settings panels, media controls, smart-home UIs)
- Small interactive surfaces where the "pressed / raised" state IS the feedback
- Low-density screens; one soft material, plenty of breathing room

## When NOT to (and what to use instead)
- Long-form text, dense data tables, forms-heavy pages → `material-you-tonal` (Material 3 Expressive)
- Playful, candy-colored consumer apps → `clay-morphism`
- Reading surfaces / body copy (neuro-soft fills are all low-contrast by construction) → solid surfaces + `surface-textures`
- High-contrast or accessibility-first products → skip it entirely; use plain flat with strong borders

## The exact recipe (ordered)
1. **Pick ONE background hue** (e.g. `#e0e5ec` light or `#2b2e36` dark). Every neumorphic element on that surface uses the SAME fill.
2. **Define tokens** (copy the block below verbatim, retune the hue — never the alpha relationships).
3. **Raised state**: `box-shadow: -8px -8px 16px var(--neo-light), 8px 8px 16px var(--neo-dark)` — light from top-left, always.
4. **Pressed/inset state**: swap to `inset` shadows with the same pair, slightly tighter spread.
5. **Text is NOT extruded.** Keep labels flat, `#1f2937`-ish on light / `#e5e7eb` on dark — never low-alpha gray on the soft fill.
6. **Focus ring is mandatory** and must not be a shadow — use a real `outline` (2–3px, high-contrast hue), since neo shadows don't read as focus.
7. **Use sparingly**: one neumorphic cluster per view. If everything extrudes, nothing does.

## Tokens (copy-paste)
```css
:root {
  --neo-bg:        #e0e5ec;   /* page bg — MUST equal element fill */
  --neo-fill:      #e0e5ec;   /* same value, on purpose */
  --neo-light:     #ffffff;   /* top-left light shadow */
  --neo-dark:      #a3b1c6;   /* bottom-right dark shadow */
  --neo-text:      #1f2937;   /* 12.6:1 on --neo-bg */
  --neo-text-dim:  #3f4a5a;   /* 7.0:1 — secondary labels only */
  --neo-accent:    #2563eb;   /* focus ring / active states — never for body text */
  --neo-radius:    16px;
  --neo-dist:      8px;
  --neo-blur:      16px;
}
/* Dark surface variant — retune, keep the ratios */
.neo-dark-surface {
  --neo-bg:   #2b2e36;
  --neo-fill: #2b2e36;
  --neo-light:#3a3e48;
  --neo-dark: #1d1f26;
  --neo-text: #e5e7eb;        /* 12.9:1 */
  --neo-text-dim:#b6bcc9;     /* 7.3:1 */
}
```

## Minimal working pattern (copy-paste)
```html
<section class="panel">
  <h2>Room controls</h2>
  <div class="neo-card">
    <span class="label">Desk lamp</span>
    <button class="neo-toggle is-on" aria-pressed="true" aria-label="Toggle desk lamp">
      <span class="knob"></span>
    </button>
  </div>
  <button class="neo-btn">Save scene</button>
  <button class="neo-btn" disabled>Unavailable</button>
</section>
<style>
.panel { background: var(--neo-bg); padding: 32px; font-family: system-ui, sans-serif; color: var(--neo-text); }
.neo-card { background: var(--neo-fill); border-radius: var(--neo-radius); padding: 20px 24px;
  display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;
  box-shadow: calc(-1 * var(--neo-dist)) calc(-1 * var(--neo-dist)) var(--neo-blur) var(--neo-light),
              var(--neo-dist) var(--neo-dist) var(--neo-blur) var(--neo-dark); }
.label { font-weight: 600; }
.neo-toggle { width: 64px; height: 34px; border: 0; border-radius: 999px; background: var(--neo-fill);
  cursor: pointer; position: relative; transition: box-shadow .25s ease;
  box-shadow: inset -4px -4px 8px var(--neo-dark), inset 4px 4px 8px var(--neo-light); }
.knob { position: absolute; top: 4px; left: 4px; width: 26px; height: 26px; border-radius: 50%;
  background: var(--neo-fill);
  box-shadow: -3px -3px 6px var(--neo-light), 3px 3px 6px var(--neo-dark);
  transition: left .25s ease, box-shadow .25s ease; }
.neo-toggle.is-on .knob { left: 34px; background: var(--neo-accent);
  box-shadow: -3px -3px 6px var(--neo-light), 3px 3px 6px var(--neo-dark); }
.neo-btn { background: var(--neo-fill); color: var(--neo-text); border: 0; border-radius: var(--neo-radius);
  padding: 14px 28px; font-weight: 600; cursor: pointer; margin-right: 12px;
  box-shadow: -6px -6px 12px var(--neo-light), 6px 6px 12px var(--neo-dark);
  transition: box-shadow .2s ease, transform .2s ease; }
.neo-btn:hover { box-shadow: -8px -8px 16px var(--neo-light), 8px 8px 16px var(--neo-dark); }
.neo-btn:active { box-shadow: inset -5px -5px 10px var(--neo-light), inset 5px 5px 10px var(--neo-dark); transform: translateY(1px); }
.neo-btn:focus-visible { outline: 3px solid var(--neo-accent); outline-offset: 3px; }
.neo-btn:disabled { color: var(--neo-text-dim); cursor: not-allowed;
  box-shadow: -3px -3px 6px var(--neo-light), 3px 3px 6px var(--neo-dark); opacity: .75; }
</style>
```

## Pressed / disabled variants (the states people skip)
- **Pressed (on any neo element)**: `box-shadow: inset -5px -5px 10px var(--neo-light), inset 5px 5px 10px var(--neo-dark);` — the exact inverse of raised.
- **Disabled**: keep the fill equal to bg, HALVE the shadow distance, drop text to `--neo-text-dim`, `cursor: not-allowed`. Never just `opacity: .4` alone — contrast craters below 4.5:1.
- **Active nav/tab**: inset shadow + accent icon/text (`var(--neo-accent)`), not a filled accent pill — fills break the same-color rule.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| shadow distance | 6–12px | >12px looks muddy, <6 loses the extrusion |
| blur | 1.5–2× distance | sharp shadows read as borders, not soft-UI |
| light shadow alpha | solid (hex), top-left | never translucent white on colored bg |
| dark shadow alpha | solid, hue-shifted dark | pure #000 kills the soft look |
| radius | 12–24px; 999px pills | consistent per surface |
| text contrast | ≥ 4.5:1, flat (no shadow text) | extruded text is a contrast failure |
| accent usage | focus ring + active icon only | never body text |

## Common mistakes (✕ hard rules)
- ✕ Element fill different from page background (the classic; the illusion dies instantly)
- ✕ Extruding body copy or small labels (contrast failure by construction)
- ✕ Shadows with alpha on a colored/gradient background (soft shadows need flat matte hues)
- ✕ Using shadows as the only focus indicator (invisible to keyboard users — use `outline`)
- ✕ Every element extruded — nav, cards, buttons, inputs all "floating" (visual mush, zero hierarchy)
- ✕ `opacity`-only disabled states (text falls under 4.5:1)
- ✕ Saturated accent fills inside neo wells (breaks the monochrome material; accent only on icons/rings)

## Definition of done
- [ ] Page background and every neo fill are the same hex value
- [ ] Light shadow top-left, dark shadow bottom-right, on every raised element
- [ ] Pressed state uses inset shadows; tested by click/keyboard (Enter/Space)
- [ ] Body text ≥ 4.5:1 on the fill (checked with a contrast tool, not eyeballed)
- [ ] `:focus-visible` shows a real outline ≥ 3px, high contrast
- [ ] Disabled state distinguishable + still ≥ 4.5:1 for its label
- [ ] One extruded cluster per view; everything else flat
- [ ] Reduced-motion respected: transitions ≤ 250ms or removed under `prefers-reduced-motion`

## Related paradigms
- `clay-morphism` — same "soft" family, but saturated fills and colored shadows; don't mix in one view
- `glass-morphism` — competing material; pick one per surface
- `material-you-tonal` — pick this instead for dense/text-heavy UI
- `surface-textures` — grain under neo adds depth; keep opacity ≤ .08
- `site-interactions` — neo pairs well with tactile press micro-motion

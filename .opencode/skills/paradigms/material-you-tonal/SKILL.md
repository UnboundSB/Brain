---
name: material-you-tonal
description: "Material You / Material 3 Expressive direction — tonal surface roles, dynamic color from a single seed hue, tonal elevation (color shift, not shadows), state layers as opacity overlays, shape scale and springy motion tokens. Use when a design calls for Material 3, Material You, dynamic color or tonal palettes: Android-flavored product UI, adaptive themes, light+dark that derives from one seed."
triggers: [material you, material 3, m3, dynamic color, tonal palette, material design, tonal elevation, state layer]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# material-you-tonal

> One-line truth: Material You is ONE seed hue pushed through tonal palettes — every surface is the seed at a different tone, and elevation is a color shift, not a shadow.

## When to use it
- Product UIs that must feel native to Android 12+ / Material 3 (settings, companion apps, responsive web)
- Light + dark themes generated from a single brand hue, not two hand-picked palettes
- Dense-ish screens that still need warmth — forms, settings, lists, cards

## When NOT to (and what to use instead)
- Playful/candy consumer brands → `clay-morphism`
- Reading surfaces / marketing editorial → solid paper + `surface-textures`
- Tactile "pressed into plastic" skeuomorphs → `skeuo-modern`
- You only need "Material-looking" buttons but not tonal roles → plain flat CSS is fine; don't fake half the system

## The exact recipe (ordered)
1. **Pick ONE seed hue** (brand primary, e.g. `#6750a4` M3 default, or your own). Derive tonal roles from it — never hand-pick grays independently.
2. **Define the token set below** (surfaceContainer ladder + containers). Keep names verbatim — they map 1:1 to M3 tokens.
3. **Elevation = tone shift**: raise surfaceContainer → High/Highest as things stack (card on bg, dialog on card). Shadow only for real floating things (FAB, dialog) and even then, subtle.
4. **State layers, not color swaps**: hover = `onPrimary @ 8%` overlay, focus = `onPrimary @ 12%`, pressed = `onPrimary @ 12%` + ripple-ish transition. Apply as `::after` with `currentColor` at low opacity — don't invent new hues per state.
5. **Shape scale**: extra-small 4px, small 8px, medium 12px, large 16px, extra-large 28px, full 999px. Buttons = full or large; cards = medium/large; dialogs = extra-large.
6. **Motion is springy**: M3 Expressive easing `cubic-bezier(.2, 0, 0, 1)` standard; emphasize `cubic-bezier(.2, 0, 0, 1)` with longer duration for large transitions. Durations: 100/200/300/500ms.
7. **Test both light and dark from the same seed.** If only one theme is tuned, it's not dynamic color — it's two static themes.

## Tokens (copy-paste) — light + dark from seed `#6750a4`
```css
:root {
  /* --- Light scheme (M3 baseline seed #6750a4) --- */
  --md-primary:              #6750a4;   /* on #fff: 5.9:1 */
  --md-on-primary:           #ffffff;
  --md-primary-container:     #eaddff;
  --md-on-primary-container:  #21005d;   /* 13.6:1 */
  --md-secondary-container:   #e8def8;
  --md-on-secondary-container:#1d192b;   /* 14.4:1 */
  --md-surface:               #fef7ff;   /* page bg — seed at tone 98 */
  --md-on-surface:            #1d1b20;   /* 16.5:1 */
  --md-on-surface-variant:    #49454f;   /* 9.1:1 — secondary text ONLY */
  --md-surface-variant:       #e7e0ec;
  --md-surface-container-low: #f7f2fa;   /* raised-1 */
  --md-surface-container:     #f3edf7;   /* raised-2 — cards */
  --md-surface-container-high:#ece6f0;   /* raised-3 — dialogs */
  --md-surface-container-highest:#e6e0e9;/* raised-4 */
  --md-outline:               #79747e;   /* 4.5:1+ borders/focus */
  --md-outline-variant:       #cac4d0;
  /* shape scale */
  --md-shape-xs: 4px;  --md-shape-sm: 8px;  --md-shape-md: 12px;
  --md-shape-lg: 16px; --md-shape-xl: 28px; --md-shape-full: 999px;
  /* motion */
  --md-ease-standard: cubic-bezier(.2, 0, 0, 1);
  --md-ease-emphasized: cubic-bezier(.2, 0, 0, 1);
  --md-dur-1: 100ms; --md-dur-2: 200ms; --md-dur-3: 300ms; --md-dur-4: 500ms;
  /* state layer opacities (on any container) */
  --md-state-hover: .08; --md-state-focus: .12; --md-state-pressed: .12;
}
@media (prefers-color-scheme: dark) {
  :root {
    --md-primary:              #d0bcff;
    --md-on-primary:           #381e72;   /* 7.3:1 */
    --md-primary-container:     #4f378b;
    --md-on-primary-container:  #eaddff;   /* 10.6:1 */
    --md-secondary-container:   #4a4458;
    --md-on-secondary-container:#e8def8;   /* 10.1:1 */
    --md-surface:               #141218;
    --md-on-surface:            #e6e0e9;   /* 15.5:1 */
    --md-on-surface-variant:    #cac4d0;   /* 10.4:1 */
    --md-surface-variant:       #49454f;
    --md-surface-container-low: #1d1b20;
    --md-surface-container:     #211f26;
    --md-surface-container-high:#2b2930;
    --md-surface-container-highest:#36343b;
    --md-outline:               #938f99;
    --md-outline-variant:       #49454f;
  }
}
```

## Minimal working pattern (copy-paste)
```html
<section class="md-page">
  <article class="md-card">
    <h2>Backup complete</h2>
    <p>Your library synced across 3 devices at 09:41.</p>
    <div class="md-actions">
      <button class="md-btn md-btn-text">Dismiss</button>
      <button class="md-btn md-btn-filled">View report</button>
    </div>
  </article>
</section>
<style>
.md-page { background: var(--md-surface); min-height: 100svh; display: grid; place-items: center;
  font-family: system-ui, sans-serif; color: var(--md-on-surface); padding: 32px; }
.md-card { background: var(--md-surface-container); border-radius: var(--md-shape-lg);
  max-width: 420px; padding: 24px;
  box-shadow: 0 1px 3px rgba(29, 27, 32, .18); }  /* subtle real lift, one shadow only */
.md-card h2 { margin: 0 0 6px; font-size: 22px; }
.md-card p { margin: 0 0 18px; color: var(--md-on-surface-variant); }
.md-actions { display: flex; justify-content: flex-end; gap: 8px; }
.md-btn { border: 0; border-radius: var(--md-shape-full); padding: 10px 22px; font-size: 15px;
  font-weight: 600; cursor: pointer; position: relative; overflow: hidden; isolation: isolate;
  transition: box-shadow var(--md-dur-2) var(--md-ease-standard); }
.md-btn::after { /* state layer — overlay, never a new hue */
  content: ""; position: absolute; inset: 0; z-index: -1; opacity: 0;
  background: currentColor; border-radius: inherit;
  transition: opacity var(--md-dur-1) var(--md-ease-standard); }
.md-btn:hover::after { opacity: var(--md-state-hover); }
.md-btn:focus-visible { outline: 3px solid var(--md-primary); outline-offset: 2px; }
.md-btn:focus-visible::after { opacity: var(--md-state-focus); }
.md-btn:active::after { opacity: var(--md-state-pressed); }
.md-btn-filled { background: var(--md-primary); color: var(--md-on-primary); }
.md-btn-filled:hover { box-shadow: 0 1px 3px rgba(29,27,32,.3), 0 2px 6px rgba(29,27,32,.15); }
.md-btn-text { background: transparent; color: var(--md-primary); }
</style>
```

## Tonal elevation ladder (the part everyone flattens)
| layer | token | use |
|---|---|---|
| flat | `--md-surface` | page background |
| +1 | `--md-surface-container-low` | nav rails, sheets behind content |
| +2 | `--md-surface-container` | cards, list containers |
| +3 | `--md-surface-container-high` | dialogs, menus |
| +4 | `--md-surface-container-highest` | highest emphasis (search bars) |
Shadows ONLY for genuinely floating elements (dialog, FAB, menu) — everything else climbs the ladder.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| seed count | ONE per brand | multi-seed = chaos, not dynamic color |
| state layer | hover .08 / focus .12 / pressed .12 | never hand-pick per-state hues |
| shape | xs4 sm8 md12 lg16 xl28 full999 | dialogs xl; buttons full/lg |
| motion | 100/200/300/500ms, ease-standard/emphasized | springy ≠ bouncy-jelly |
| outline/borders | `--md-outline` 1px | focus via outline, not border-color alone |
| text on containers | `on-*` token matched to its container | never white on `primary-container` |

## Common mistakes (✕ hard rules)
- ✕ Hand-picking gray surfaces unrelated to the seed (that's static theming wearing a Material costume)
- ✕ Drop shadows on every card (M3 elevation is tonal — shadows are for real floaters only)
- ✕ New hue per state (hover-green, pressed-blue…) — states are `currentColor` opacity layers
- ✕ White text on `primary-container` (use `on-primary-container` — that's what it's for)
- ✕ Tuning only the light scheme; dark ships untested (or vice versa)
- ✕ Shape scale ignored — 6px radii everywhere (that's "Material 2 with extra steps")
- ✕ Emphasized easing on micro-interactions (bouncy buttons on every hover = exhausting)

## Definition of done
- [ ] One seed hue; all surfaces derive from it (documented in tokens)
- [ ] Light + dark both tuned; `prefers-color-scheme` swap tested, no hard-coded hex in components
- [ ] Elevation via surfaceContainer ladder; shadows only on dialogs/FAB/menus
- [ ] State layers via `currentColor` overlay; no per-state hues invented
- [ ] Body text ≥ 4.5:1 against its actual container token (checked with a contrast tool)
- [ ] Focus-visible ≥ 3px outline in `primary`; full keyboard path works
- [ ] Shape scale applied consistently (buttons/cards/dialogs)
- [ ] Motion ≤ 300ms for interactions; `prefers-reduced-motion` respected

## Related paradigms
- `skeuo-modern` — for one tactile accent element (a dial, a switch) inside an otherwise tonal UI
- `neo-morphism` — competing soft material; don't mix in one view
- `glass-morphism` — for media-rich overlays on top of tonal pages
- `aurora-mesh` — tonal UI pairs well with a subtle aurora backdrop in heroes
- `site-interactions` — state-layer press feedback and springy transitions are built in

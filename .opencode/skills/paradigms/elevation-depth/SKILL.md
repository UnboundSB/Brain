---
name: elevation-depth
description: "Shadow as a design-token scale (xs/sm/md/lg/xl) with ambient vs key light, tinted shadows, hairline-border pairing, and a dark-mode rule (shadows useless → lighten the surface). Use when building cards, popovers, modals, nav, or any layered UI needing depth."
triggers: [elevation, box shadow, shadow scale, depth, z-index, layered surfaces, tinted shadow, dark mode elevation, surface lift]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# elevation-depth

> One-line truth: elevation is a *token scale with one light source* — if every shadow in the view points a different direction, nothing looks lifted.

## When to use it
- Layered UI: cards → dropdowns → popovers → modals → toasts, each a distinct step
- Design systems needing a re-usable z-index + shadow ramp instead of ad-hoc `box-shadow` guesses
- Dark-mode surfaces where "lift" must come from surface lightness, not black alpha

## When NOT to (and what to use instead)
- Flat editorial pages → `hairline-rules` (1px lines, not shadows, separate sections)
- Glass/frosted layers → `glass-morphism` (its glow-stroke does the lifting)
- Tactile "pressed into clay" look → `neo-morphism` (inset shadows, deliberately soft)
- Decorative glows/neon → not elevation; treat as surface effect, not depth

## The exact recipe (ordered)
1. **One light source.** Key light top-left, slightly above. All shadows cast down-right or straight down. Never mix directions.
2. **Two-part shadows.** Every level = ambient (large blur, low alpha, wide spread) + key (smaller blur, slightly higher alpha, tight offset). One layer alone looks like a smudge.
3. **Tint the shadow** toward the background hue — navy page → navy shadow; warm paper → warm brown shadow. Never pure `#000` at high alpha; it reads dirty.
4. **Pair with a hairline.** 1px `rgba(hue, .12)` border on the raised element — shadow separates from the page, the hairline defines the edge crisply.
5. **Dark mode: shadows are nearly useless.** Replace lift with *surface lightness*: each elevation step lightens the surface (+3–6% L) and adds a faint top highlight. Keep shadows only for true overlays (modals/toasts).
6. **Tokenize z-index alongside shadow.** Each elevation level pairs a shadow with a z-index step so stacking bugs are designed out, not patched.
7. **Never animate shadow spread** for hover; animate `transform` (translateY −2px) and crossfade to the next shadow level.

## Tokens (copy-paste)
```css
:root {
  /* Light: navy-tinted shadows, one key light top-left */
  --shadow-xs: 0 1px 2px rgba(23, 32, 64, .06), 0 1px 1px rgba(23, 32, 64, .04);
  --shadow-sm: 0 1px 2px rgba(23, 32, 64, .05), 0 4px 8px rgba(23, 32, 64, .07);
  --shadow-md: 0 2px 4px rgba(23, 32, 64, .05), 0 10px 20px rgba(23, 32, 64, .09);
  --shadow-lg: 0 4px 8px rgba(23, 32, 64, .06), 0 18px 36px rgba(23, 32, 64, .12);
  --shadow-xl: 0 8px 16px rgba(23, 32, 64, .07), 0 30px 60px rgba(23, 32, 64, .16);
  --ring-hairline: inset 0 0 0 1px rgba(23, 32, 64, .12);
  /* z-index steps paired 1:1 with shadow levels */
  --z-base: 0; --z-raised: 10; --z-dropdown: 100; --z-sticky: 200;
  --z-overlay: 300; --z-modal: 400; --z-toast: 500;
  /* Dark-mode surface ramp (L steps ~ +4%) */
  --surface-0: #14161c; --surface-1: #1b1e26; --surface-2: #222633;
  --surface-3: #2a2f3d; --surface-4: #343a4a;
  --surface-highlight: inset 0 1px 0 rgba(255, 255, 255, .06);
}
```

## Minimal working pattern (copy-paste)
```html
<div class="card elev-2">Card</div>
<div class="card elev-3">Popover</div>
<div class="card elev-4">Modal</div>
<button class="card elev-1 hover-lift">Button</button>
<style>
:root { color-scheme: light dark; }
body { background: #eef0f6; font-family: system-ui, sans-serif; }
.card { background: #fff; border-radius: 14px; padding: 18px 22px;
  border: 1px solid rgba(23, 32, 64, .10); }
.elev-1 { box-shadow: var(--shadow-xs); z-index: var(--z-raised); }
.elev-2 { box-shadow: var(--shadow-sm); z-index: var(--z-raised); }
.elev-3 { box-shadow: var(--shadow-md); z-index: var(--z-dropdown); }
.elev-4 { box-shadow: var(--shadow-lg), var(--ring-hairline); z-index: var(--z-modal); }
.hover-lift { transition: transform .18s ease, box-shadow .18s ease; cursor: pointer; }
.hover-lift:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
@media (prefers-color-scheme: dark) {
  body { background: var(--surface-0); color: #e8eaf0; }
  .card { background: var(--surface-1); border-color: rgba(255,255,255,.07);
    box-shadow: var(--surface-highlight); }   /* no drop shadow */
  .elev-2 { background: var(--surface-2); }
  .elev-3 { background: var(--surface-3); }
  .elev-4 { background: var(--surface-4);             /* lift = lighter surface */
    box-shadow: var(--surface-highlight), 0 24px 48px rgba(0,0,0,.5); } /* shadow only for true overlays */
}
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| levels | exactly 5 (xs→xl) | more = nobody knows which to use |
| key-light offset | y 1–8px, x 0–2px | x always ≤ y; light is above you |
| blur ratio | ambient blur ≈ 4× offset | xs: 2px/1px … xl: 60px/8px |
| alpha | .04–.16 total | never > .2; layer two low-alpha shadows instead |
| tint | hue of page bg, sat −20% | navy bg → rgba(23,32,64,…) |
| dark-mode step | +3–6% L per level | stop at ~surface-4; text contrast governs |
| z-index gap | 10/100/200… | gaps leave room for third-party embeds |

## Common mistakes (✕ hard rules)
- ✕ Pure black shadows at alpha > .2 (dirty, muddy, "2014 drop shadow")
- ✕ One-layer shadows (ambient OR key, never both) — depth needs the pair
- ✕ Shadows with mixed light directions in one view
- ✕ Using shadows in dark mode for ordinary cards (invisible) instead of surface lightness + top highlight
- ✕ Animating `box-shadow` blur/spread on hover (janky); animate transform + crossfade level
- ✕ z-index 999999 / 1-off values instead of the token ramp
- ✕ Shadow on a transparent/translucent element (shadow ignores alpha shape of border-radius only, not content) — give it a real background

## Definition of done
- [ ] Exactly five shadow tokens + paired z-index tokens in `:root`
- [ ] Every shadow is two-part (ambient + key), tinted to the page hue
- [ ] Light direction identical across the whole view
- [ ] Dark mode uses surface-lightness ramp; shadows reserved for overlays ≥ modal level
- [ ] Raised elements carry the hairline border (or inset ring) alongside the shadow
- [ ] Hover lift uses `transform` + level crossfade, not animated blur
- [ ] No raw z-index literals outside the token file

## Related paradigms
- `hairline-rules` — the 1px companion that defines edges shadows can't
- `glass-morphism` — alternative lift mechanism for translucent layers
- `motion-tokens` — hover/press transitions consume `--dur-fast` / `--ease-standard`
- `icon-systems` — pressable icon buttons lift one shadow level on hover

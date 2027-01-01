---
name: clay-morphism
description: "Claymorphism — puffy, candy-colored 3D surfaces with big radii, inner top highlight, bottom inset shadow and a soft outer colored shadow. Use when a design calls for playful, consumer, kid-friendly or snacky UI: buttons, cards, toggles in wellness, finance-for-humans, kids and lifestyle apps."
triggers: [claymorphism, clay morphism, puffy ui, candy ui, soft 3d, clay button, clay card, squishy ui]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# clay-morphism

> One-line truth: clay is inflated UI — if the surface doesn't look like it would bounce when tapped, it isn't clay.

## When to use it
- Playful consumer apps: wellness, habits, kids, fintech-for-humans, snackable onboarding
- Big touch targets where the "squish" press state is delightful feedback
- Marketing pages and empty states that need warmth, not seriousness

## When NOT to (and what to use instead)
- Dense enterprise/admin surfaces → `material-you-tonal` (Material 3 Expressive)
- Serious editorial or reading-heavy content → solid paper + `surface-textures`
- Muted monochrome or "professional tool" brands → `neo-morphism` (if restrained) or flat
- More than ~3 saturated hues on one screen → redesign; clay amplifies hue chaos

## The exact recipe (ordered)
1. **Pick 1–2 candy hues + one warm neutral page.** Clay pops against warm off-white (`#f6f0e8`) or deep plum (`#241b2e`) — never pure white, never pure black.
2. **Define tokens** (copy the block below verbatim, retune hues to your palette).
3. **Radius is big**: 24–40px on cards, 999px on buttons/pills. Below 20px it reads as ordinary rounded, not clay.
4. **Triple shadow stack**: inner white highlight top (`inset 0 2px 2px rgba(255,255,255,.7)`), inner bottom shade (`inset 0 -6px 8px rgba(0,0,0,.12)`), outer soft COLORED shadow (`0 12px 24px <hue-at-40%-alpha>`).
5. **Press = squish**: `transform: translateY(2px) scale(.98)` + reduced outer shadow + deeper inset bottom. 180ms spring-ish easing.
6. **Text on clay is dark-on-light or white-on-deep-clay only** — mid-saturation clay with white text fails 4.5:1.
7. **One clay family per viewport.** A clay hero + neo buttons + flat cards = mush.

## Tokens (copy-paste)
```css
:root {
  --clay-page:      #f6efe6;   /* warm off-white page */
  --clay-ink:       #2d2233;   /* 13.9:1 on page */
  --clay-ink-soft:  #554a5e;   /* 7.6:1 — secondary text ONLY */
  --clay-pink:      #ff8fb1;   /* puffy pink surface */
  --clay-pink-deep: #d64570;   /* deep clay for white text (4.6:1) */
  --clay-mint:      #8fe3c0;
  --clay-mint-deep: #146c43;   /* deep clay for white text (5.1:1) */
  --clay-lav:       #c4b0f5;
  --clay-lav-deep:  #5b3fbf;   /* deep clay for white text (6.0:1) */
  --clay-radius:    28px;
  --clay-shadow:    0 12px 24px rgba(45, 34, 51, .18);
  --clay-hi:        rgba(255, 255, 255, .75);  /* inner top highlight */
  --clay-lo:        rgba(45, 34, 51, .16);     /* inner bottom shade */
}
```

## Minimal working pattern (copy-paste)
```html
<section class="clay-page">
  <article class="clay-card">
    <span class="clay-tag">Day 12 streak</span>
    <h2>Morning walk</h2>
    <p>You kept the habit alive. One more sunrise to go.</p>
    <button class="clay-btn">Keep it up</button>
  </article>
</section>
<style>
.clay-page { background: var(--clay-page); min-height: 100svh; display: grid; place-items: center;
  font-family: system-ui, sans-serif; color: var(--clay-ink); padding: 32px; }
.clay-card { background: var(--clay-pink); border-radius: var(--clay-radius);
  max-width: 380px; padding: 28px;
  box-shadow: inset 0 3px 3px var(--clay-hi),          /* inner top highlight */
              inset 0 -8px 10px var(--clay-lo),         /* inner bottom shade  */
              0 14px 28px rgba(214, 69, 112, .35); }    /* outer COLORED shadow */
.clay-tag { display: inline-block; background: rgba(255,255,255,.65); border-radius: 999px;
  padding: 6px 14px; font-size: 13px; font-weight: 700; color: var(--clay-ink); margin-bottom: 10px; }
.clay-card h2 { margin: 0 0 6px; font-size: 28px; color: var(--clay-ink); }
.clay-card p { margin: 0 0 18px; color: #3d2f47; font-weight: 500; }  /* 8.1:1 on pink */
.clay-btn { background: var(--clay-pink-deep); color: #fff; border: 0; border-radius: 999px;
  padding: 14px 28px; font-size: 16px; font-weight: 700; cursor: pointer;
  box-shadow: inset 0 2px 2px rgba(255,255,255,.45),
              inset 0 -4px 6px rgba(0,0,0,.22),
              0 10px 20px rgba(214, 69, 112, .45);
  transition: transform .18s cubic-bezier(.34, 1.56, .64, 1), box-shadow .18s ease; }
.clay-btn:hover { transform: translateY(-2px);
  box-shadow: inset 0 2px 2px rgba(255,255,255,.45), inset 0 -4px 6px rgba(0,0,0,.22),
              0 14px 26px rgba(214, 69, 112, .5); }
.clay-btn:active { transform: translateY(2px) scale(.97);
  box-shadow: inset 0 2px 3px rgba(255,255,255,.3), inset 0 -2px 4px rgba(0,0,0,.28),
              0 4px 8px rgba(214, 69, 112, .4); }
.clay-btn:focus-visible { outline: 3px solid var(--clay-ink); outline-offset: 3px; }
</style>
```

## Color pairings that pass contrast
| surface | text | ratio |
|---|---|---|
| `--clay-pink` #ff8fb1 | `--clay-ink` #2d2233 | 8.4:1 ✓ |
| `--clay-mint` #8fe3c0 | `--clay-ink` #2d2233 | 10.6:1 ✓ |
| `--clay-lav`  #c4b0f5 | `--clay-ink` #2d2233 | 9.3:1 ✓ |
| `--clay-pink-deep` #d64570 | `#ffffff` | 4.6:1 ✓ |
| `--clay-lav-deep` #5b3fbf | `#ffffff` | 6.0:1 ✓ |
| `--clay-pink` #ff8fb1 | `#ffffff` | 2.1:1 ✕ never |
| `--clay-mint` #8fe3c0 | `#ffffff` | 1.6:1 ✕ never |

## Compressed reference
| knob | safe range | note |
|---|---|---|
| radius | 24–40px cards / 999px pills | <20px = ordinary rounded |
| inner top highlight | 1–4px, white .5–.8 alpha | the "inflated" cue |
| inner bottom shade | 6–10px, ink .12–.22 alpha | depth, not dirt |
| outer shadow | blur 12–28px, hue-colored, alpha ≤ .5 | never pure black/gray |
| saturated hues per view | ≤ 3 | pink + mint + neutral max |
| press scale | .96–.98 | below .94 = broken toy |
| text on clay | ≥ 4.5:1 (see table) | pastel clay + white text fails |

## Common mistakes (✕ hard rules)
- ✕ White text on pastel clay (2:1 — unreadable; use ink text or deep-clay fills)
- ✕ Pure black/gray outer shadows (clay shadows are colored — match the hue family)
- ✕ More than 3 saturated hues fighting on one screen (candy chaos, no hierarchy)
- ✕ Small radii (12–16px) — that's just rounded flat design wearing a clay costume
- ✕ Clay on dense dashboards/data grids (legibility and density lose to puff)
- ✕ Removing the inner highlight but keeping the outer shadow (reads as a flat drop shadow, not clay)
- ✕ No `:active` squish — the press IS the payoff of this material

## Definition of done
- [ ] Page is warm off-white or deep plum — not `#fff`, not `#000`
- [ ] Radii ≥ 24px (cards) / 999px (pills); inner highlight + inner shade + colored outer shadow all present
- [ ] Text on every clay surface ≥ 4.5:1 (checked with a contrast tool)
- [ ] Press state squishes (translateY + scale) with springy easing ≤ 220ms
- [ ] `:focus-visible` outline present, ≥ 3px, high contrast
- [ ] ≤ 3 saturated hues in view; `prefers-reduced-motion` disables the bounce
- [ ] Works at 320px width — clay targets are big, layout must not overflow

## Related paradigms
- `neo-morphism` — same soft family, monochrome and matte; clay is saturated and glossy
- `glass-morphism` — competing material; never both in one view
- `material-you-tonal` — pick this instead for dense/text-heavy product UI
- `site-interactions` — clay begs for squish micro-motion and magnetic buttons
- `surface-textures` — grain under clay adds tooth; keep opacity ≤ .08

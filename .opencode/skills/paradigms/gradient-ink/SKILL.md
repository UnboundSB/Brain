---
name: gradient-ink
description: "Gradient text and gradient accents done with discipline — background-clip: text on display type, single-hue-family duotones, gradients with jobs (data viz, focus rings, progress), never the purple-to-blue wash on everything. Use when a design needs gradient headlines, gradient accents, duotone display type, gradient focus rings: background-clip text."
triggers: [gradient text, background-clip text, duotone gradient, gradient accent, gradient headline, gradient focus ring, gradient progress bar, text gradient css]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# gradient-ink

> One-line truth: a gradient is a spotlight, not a wallpaper — if everything is gradient, nothing is.

## When to use it
- Display/headline type (step-4 and up) that deserves one moment of color
- Accents with a job: focus rings, progress fills, data-viz scales, active-nav markers
- Duotone wordmarks, eyebrow labels, stat numerals — small surface area, high payoff

## When NOT to (and what to use instead)
- Body copy, captions, or UI labels → solid colors (`color-dark-mode` tokens); gradient text < 24px fails contrast checks
- Every section background → pick one gradient moment per view, or use `aurora-mesh` for a vivid hero backdrop
- Purple→blue diagonal over the whole hero with white Inter on top → delete; that's the AI-slop tell
- Gradient borders on every card → one accent per component, maximum

## The exact recipe (ordered)
1. **Assign the gradient a job**: hero headline, focus indicator, progress, or data scale. If you can't name the job, use solid.
2. **Single hue family** (analogues ±30°) or a true duotone (exactly 2 hues). No 3-stop rainbows.
3. **Dark-to-light within the family** — gradient should read as light across one ink, not a new color per stop.
4. **Display sizes only for text** (`--step-3` and up, ≥ ~28px). Below that, background-clip text is noise.
5. **Ship the fallback**: `@supports (background-clip: text)` with a solid `color` otherwise.
6. **Focus rings gradients**: two-tone ring at full saturation, but the *outline fallback* stays solid.
7. **Test on both themes** — a light-theme duotone can vanish on dark surfaces (see `color-dark-mode`).

## Tokens (copy-paste)
```css
:root {
  --ink-grad-a: oklch(32% 0.09 262);   /* deep ink (single family) */
  --ink-grad-b: oklch(58% 0.16 262);   /* mid */
  --ink-grad-c: oklch(74% 0.13 240);   /* light edge, hue shift ≤ 25° */
  --grad-display: linear-gradient(115deg, var(--ink-grad-a) 0%, var(--ink-grad-b) 55%, var(--ink-grad-c) 100%);
  --grad-focus: linear-gradient(90deg, #2563eb, #06b6d4);
  --grad-progress: linear-gradient(90deg, oklch(55% 0.17 160), oklch(70% 0.15 160));
}
[data-theme="dark"] {
  --ink-grad-a: oklch(78% 0.12 262);
  --ink-grad-b: oklch(86% 0.10 262);
  --ink-grad-c: oklch(92% 0.07 245);
  --grad-display: linear-gradient(115deg, var(--ink-grad-a) 0%, var(--ink-grad-b) 55%, var(--ink-grad-c) 100%);
}
```

## Minimal working pattern (copy-paste)
```html
<section class="hero">
  <p class="eyebrow">Axiom 2.0</p>
  <h1 class="display-ink">Clarity, tuned like an instrument.</h1>
  <p class="lede">One gradient, one headline. Everything else is solid ink on paper.</p>
  <button class="cta">Start listening</button>
  <div class="meter" role="progressbar" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100" aria-label="Deploy progress">
    <span style="width: 72%"></span>
  </div>
</section>
<style>
.hero { min-height: 60vh; display: grid; align-content: center; gap: 1rem; padding: 4rem 8vw; }
.eyebrow { font-size: .75rem; letter-spacing: .1em; text-transform: uppercase; color: #555; margin: 0; }
.lede { max-width: var(--measure, 65ch); color: #333; font-size: 1.125rem; margin: 0; }
.display-ink { font-size: var(--step-4, clamp(2.4rem, 2.1rem + 1.7vw, 2.75rem));
  line-height: 1.08; text-wrap: balance; margin: 0; max-width: 20ch; color: #16213e; }
@supports ((background-clip: text) or (-webkit-background-clip: text)) {
  .display-ink { background: var(--grad-display);
    -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent; color: transparent; }
}
.cta { justify-self: start; padding: .75rem 1.5rem; border-radius: 999px; border: 0;
  background: var(--ink-grad-a); color: #fff; font-weight: 600; cursor: pointer; }
.cta:focus-visible { outline: 3px solid transparent;
  background: linear-gradient(var(--ink-grad-a), var(--ink-grad-a)) padding-box,
              var(--grad-focus) border-box;
  border: 3px solid transparent; border-radius: 999px; }
.meter { height: 6px; border-radius: 999px; background: #e4e4e8; overflow: hidden; max-width: 320px; }
.meter span { display: block; height: 100%; background: var(--grad-progress); }
</style>
```

## Gradient jobs cheatsheet
- **Focus ring**: `border: 3px solid transparent; background: linear-gradient(surface,surface) padding-box, var(--grad-focus) border-box;` — double-background trick, works on border-radius.
- **Progress/meter**: single-hue-family gradient, animated via `width` transform or `scaleX` (never `background-position` jank).
- **Data viz scale**: sequential (light→dark one hue) for magnitude; diverging (two hues, neutral midpoint) for +/-; never rainbow for ordered data.
- **Active nav marker**: 2–3px gradient underline, `transform: scaleX` on state change.

## The purple-blue ban (and why)
`linear-gradient(135deg, #7c3aed, #2563eb)` over a whole hero, white Inter semibold on top, three feature cards with gradient icon chips — this is the single most-reproduced AI-generated layout. It fails for three concrete reasons: the two hues are neither analogues nor a designed duotone, the gradient carries no information, and the white text on mid-purple lands near 3:1. If you catch it in a diff, replace it with token `--accent` solid + one display-size gradient word, nothing more.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| hue spread (display) | ≤ 25–40° | single family; >45° reads "new color" |
| duotone hues | exactly 2 | second hue is the accent — justify it |
| gradient stops | 2–3 | more = mud |
| application size | ≥ 28px text only | clip text at small sizes fails AA |
| direction | 100–135° diagonal | vertical/horizontal only with intent |
| alpha stops | avoid in text | transparent stops create banding on clip text |
| focus ring | 2–3px, 4.5:1 vs. adjacent | solid outline fallback always ships |

## Common mistakes (✕ hard rules)
- ✕ Purple→blue/pink gradient on every heading and CTA (the house style of unstyled AI output — banned)
- ✕ Gradient text below ~24px, or body copy with `background-clip: text`
- ✕ Rainbow 3+ hue gradients (reads as a progress bar for a canceled game)
- ✕ Dropping the `@supports` fallback (old Safari renders invisible text)
- ✕ `color: transparent` without `background-clip: text` in the same rule
- ✕ Gradient on placeholder text or disabled controls (contrast unmeasurable)
- ✕ Gradient wash on the page background + gradient panels + gradient text simultaneously
- ✕ Forgetting reduced-motion: animated gradients must respect `prefers-reduced-motion`

## Definition of done
- [ ] Every gradient has a named job (headline / focus / progress / data) documented in code comment or token name
- [ ] ≤ 2 hue families per gradient; display text ≥ 28px for clip text
- [ ] `@supports` + solid fallback present; verified with clip disabled
- [ ] Focus-visible gradient ring has a solid-outline fallback; contrast ≥ 3:1 against adjacent colors
- [ ] Both themes checked; dark theme gradient values overridden in `[data-theme="dark"]`
- [ ] No other element on the view uses gradient (one moment, not five)

## Related paradigms
- `color-dark-mode` — gradient stops derive from the same OKLCH ramp
- `type-scale` — gradient text only earns its keep above step-3
- `contrast-accessibility` — verify the end stops, not just the midpoint
- `aurora-mesh` — if you want gradient ambience for a page, that's this, not gradient-ink
- `data-viz` — sequential/diverging scales are gradient-ink's strictest use case

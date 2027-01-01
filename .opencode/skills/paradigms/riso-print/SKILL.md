---
name: riso-print
description: "Risograph/print-poster aesthetic — 2-3 spot inks, multiply-blend overlaps, halftone dot overlays, slight headline misregistration (offset duplicate), grain, duotone imagery. For culture, music, zine, festival and creative studio pages that want a hand-printed, limited-edition feel."
triggers: [riso print, risograph, spot color, halftone, misregistration, duotone, print poster, zine aesthetic]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# riso-print

> One-line truth: riso is the beauty of a print shop floor — two imperfect ink passes, never a smooth digital gradient.

## When to use it
- Culture/music/festival lineups, zine archives, indie publisher pages
- Creative-studio portfolios and campaign microsites that want tactility
- Poster-like hero sections with huge type and a strictly limited palette

## When NOT to (and what to use instead)
- Corporate trust/fintech/compliance → `swiss-international` or `blueprint-technical`
- Reading-dense product docs → plain paper surfaces
- Anything needing photographic realism in full color → riso is 2–3 inks, period
- Soft, gentle, friendly SaaS → `clay-morphism`

## The exact recipe (ordered)
1. **Pick 2 inks + paper.** Classic duos: fluorescent pink + teal on cream; orange + blue on off-white; black + one spot on kraft. Never more than 3 inks.
2. **Paper first** — warm off-white (#f6f0e4) with grain. Pure #fff kills the printed illusion.
3. **Lock the overlap rule**: overlapping inks are `mix-blend-mode: multiply` so pink×teal = dark violet. Multiply only works on light grounds — don't multiply on dark.
4. **Halftone overlays** — radial-gradient dot pattern (data-URI or CSS gradient) on image areas or shadow shapes, low-to-mid opacity.
5. **Misregister the headline** — duplicate the text in ink 2, offset by 2–6px, behind the ink 1 layer. Two copies, never three.
6. **Duotone images** — grayscale image + `mix-blend-mode` color layer, or CSS `filter: grayscale(1) contrast(1.05)` over an ink-tinted base. No full-color photos.
7. **Grain everywhere** — SVG feTurbulence noise at .05–.09 opacity. Riso grain is coarser than glass grain.
8. **Type**: condensed grotesque or slab for headlines, uppercase, tight leading. Body in a readable serif or grotesk.

## Tokens (copy-paste)
```css
:root {
  --riso-paper: #f6f0e4;         /* warm uncoated stock */
  --riso-ink-1: #ff48b0;         /* fluorescent pink */
  --riso-ink-2: #0078bf;         /* riso teal/blue */
  --riso-ink-3: #1a1a1a;         /* optional near-black, use sparingly */
  --riso-overlap: multiply;
  --riso-grain-opacity: .07;
  --riso-dot-size: 5px;          /* halftone cell */
  --riso-misreg: 4px;            /* headline offset */
}
```

## Offset-headline pattern (copy-paste)
```html
<h1 class="riso-head" data-text="PAPER JAM">PAPER JAM</h1>
<style>
.riso-head { position: relative; font-family: "Arial Black", ui-sans-serif, system-ui, sans-serif;
  font-size: clamp(3rem, 14vw, 8.5rem); line-height: .88; letter-spacing: -0.02em;
  text-transform: uppercase; color: var(--riso-ink-1); margin: 0; }
.riso-head::before { content: attr(data-text); position: absolute; left: 0; top: 0;
  color: var(--riso-ink-2); z-index: -1;
  transform: translate(var(--riso-misreg), calc(var(--riso-misreg) * .75));
  mix-blend-mode: multiply; }
</style>
```

## Halftone + duotone overlay (copy-paste)
```html
<figure class="riso-duo">
  <img src="subject.jpg" alt="Singer on stage, duotone print">
  <div class="halftone" aria-hidden="true"></div>
  <figcaption>LIVE AT THE VIC — 2-COLOR EDITION OF 180</figcaption>
</figure>
<style>
.riso-duo { position: relative; overflow: hidden; background: var(--riso-ink-2); border: 2px solid var(--riso-ink-3); }
.riso-duo img { display: block; width: 100%; mix-blend-mode: multiply;
  filter: grayscale(1) contrast(1.15) brightness(1.08); opacity: .92; }
.halftone { position: absolute; inset: 0; pointer-events: none; opacity: .5;
  background-image: radial-gradient(circle at center, var(--riso-ink-2) 32%, transparent 34%);
  background-size: var(--riso-dot-size) var(--riso-dot-size);
  mix-blend-mode: multiply; }
.riso-duo figcaption { font-family: ui-monospace, monospace; font-size: .68rem;
  letter-spacing: .14em; text-transform: uppercase; padding: .6rem .75rem;
  background: var(--riso-paper); color: var(--riso-ink-3); border-top: 2px solid var(--riso-ink-3); }
</style>
```

## Full poster hero (copy-paste)
```html
<header class="poster">
  <p class="kicker">SAT 14.03 — THE VIC ON BLOOR</p>
  <h1 class="riso-head" data-text="PAPER JAM">PAPER JAM</h1>
  <p class="sub">Four risograph presses. One night. Two hundred prints, never reprinted.</p>
  <a class="ticket" href="#tix">GET A PRINT + TICKET</a>
</header>
<style>
.poster { background: var(--riso-paper); color: var(--riso-ink-3); min-height: 92svh;
  display: grid; align-content: center; gap: 1.25rem; padding: clamp(1.5rem, 5vw, 4rem);
  position: relative; font-family: ui-sans-serif, system-ui, sans-serif; }
/* grain over everything */
.poster::after { content: ""; position: absolute; inset: 0; pointer-events: none;
  opacity: var(--riso-grain-opacity);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23n)' opacity='0.9'/%3E%3C/svg%3E"); }
.kicker { font-family: ui-monospace, monospace; letter-spacing: .18em; font-size: .72rem; color: var(--riso-ink-2); margin: 0; }
.sub { max-width: 34ch; font-size: 1.1rem; line-height: 1.45; margin: 0; }
.ticket { justify-self: start; background: var(--riso-ink-1); color: var(--riso-ink-3);
  border: 2px solid var(--riso-ink-3); box-shadow: 4px 4px 0 var(--riso-ink-2);
  padding: .8rem 1.4rem; font-weight: 800; letter-spacing: .06em; text-decoration: none;
  text-transform: uppercase; font-size: .85rem; }
.ticket:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 var(--riso-ink-2); }
.ticket:focus-visible { outline: 3px solid var(--riso-ink-2); outline-offset: 3px; }
</style>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| ink count | 2–3 | more inks = offset print, not riso |
| misregistration | 2–6px | beyond 6px reads as a bug, not charm |
| grain opacity | .05–.09 | coarse noise; riso dots are bigger than glass grain |
| halftone dot | 4–7px cell, 30–40% dot | larger dots on bigger prints |
| multiply overlap | inks on paper only | never on dark grounds |
| headline size | ≥ 4rem equivalent | riso is poster-scale type |
| paper tone | #f2–#f8 warm | pure white breaks the conceit |

## Common mistakes (✕ hard rules)
- ✕ More than 3 spot colors (that's commercial offset, not riso)
- ✕ Misregistration > 6px, or a third ghost copy — two passes is the whole joke
- ✕ Multiply blending on a dark background (multiply on black = black hole)
- ✕ Smooth gradients presented as "shaded" — use halftone dots or flat ink bands
- ✕ Full-color photography — grayscale × multiply only, or don't use photos
- ✕ Glossy shadows/glows/blur — the aesthetic is matte, dry, hand-fed
- ✕ Tiny body copy in the spot pink — pink on cream fails contrast; body stays graphite/black

## Definition of done
- [ ] Exactly 2 (or 3 with black) spot inks + warm paper, named as tokens
- [ ] Overlaps use `mix-blend-mode: multiply` and were checked on the paper color
- [ ] Headline misregistration present (2–6px, ink-2 ghost behind ink-1 or vice versa)
- [ ] Grain overlay is an SVG data-URI, no extra network request
- [ ] Duotone imagery only; alt text describes the print, not "image"
- [ ] Body text ≥ 4.5:1 on paper (spot pink never used for small text)
- [ ] Print stylesheet sane — riso pages print like posters

## Related paradigms
- `surface-textures` — grain theory shared with paper finishes
- `neo-brutalism` — cousin in bold borders + hard offset shadows; brutalism is louder, riso is warmer
- `aurora-mesh` — opposite pole: glow vs. matte ink
- `swiss-international` — shares grid discipline; riso breaks the grid on purpose
- `blueprint-technical` — shares mono captions; blueprint is precise, riso is approximate

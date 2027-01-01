---
name: skeuo-modern
description: "Modern skeuomorphism — realistic materials (leather, paper, brushed metal, glass dials, toggles) rendered flat-ish: subtle gradients, one realistic element per screen. Use when a design calls for tactile realism with restraint: audio gear UIs, automotive dashboards, camera apps, premium instrument panels."
triggers: [skeuomorphism, skeuo modern, modern skeuomorphism, realistic ui, leather texture, brushed metal, glass dial, analog toggle]
license: MIT
metadata:
  tags: [paradigm, morphisms, frontend, css]
---

# skeuo-modern

> One-line truth: modern skeuomorphism renders ONE material convincingly and keeps everything else flat — the moment two skeuomorphs compete, it's gaudy fake 3D, not craft.

## When to use it
- Audio/instruments, cameras, automotive clusters, watch faces — contexts where real-world affordances ARE the UX
- A single hero control per screen: a volume dial, a toggle, a shutter
- Premium brands that want warmth and physicality without full nostalgia

## When NOT to (and what to use instead)
- Dense enterprise/admin surfaces → `material-you-tonal`
- Reading surfaces / body copy (texture behind text = legibility loss) → solid paper + `surface-textures`
- Playful/candy consumer apps → `clay-morphism`
- Multiple competing realisms on one screen (leather + brushed chrome + glass everywhere) → redesign; pick one material

## The exact recipe (ordered)
1. **Name the ONE material** for the screen (brushed aluminum? paper? leather?). Everyone on the team must be able to say it in one word.
2. **Define tokens** (copy the block below verbatim, retune hues to your material).
3. **Subtle gradients only**: 2–3 stops, ≤ 12% lightness delta. If you can see each gradient stop as a band, you went too far.
4. **Edges sell the material**: 1px highlight on top + 1px shade on bottom (the classic machined edge), plus a tight inner shadow for depth.
5. **Realism hierarchy rule**: one realistic element per screen max. The toggle is the star; the surrounding card is a *hint* of the same material, flat-rendered.
6. **Shadows stay physical**: light from top, soft contact shadow below — never colored ambient glows.
7. **Test at 1× and 2× DPI.** Skeuomorphism lives and dies on 1px details; verify they survive scaling.

## Tokens (copy-paste)
```css
:root {
  /* paper material */
  --paper-bg:      #f3efe6;   /* warm stock */
  --paper-ink:     #2b2620;   /* 13.9:1 */
  --paper-fiber:   rgba(43, 38, 32, .05);
  /* brushed metal material */
  --metal-hi:      #d9dde3;   /* top of gradient */
  --metal-mid:     #b8bec7;
  --metal-lo:      #8f96a1;   /* bottom of gradient */
  --metal-edge-hi: rgba(255,255,255,.9);  /* 1px top machined highlight */
  --metal-edge-lo: rgba(20,24,30,.35);    /* 1px bottom shade */
  --metal-text:    #1f242c;   /* 15:1 on mid */
  /* shared */
  --skeuo-radius:  12px;
  --skeuo-face:    #e8e5dd;
}
```

## Minimal working pattern (copy-paste)
A paper card containing a brushed-metal toggle — the realistic toggle is the ONE skeuomorph; the card is flat paper with a fiber hint.
```html
<section class="skeuo-page">
  <article class="paper-card">
    <h2>Studio monitors</h2>
    <p>Reference pair, desk position.</p>
    <button class="metal-toggle is-on" aria-pressed="true" aria-label="Toggle studio monitors">
      <span class="toggle-track"><span class="toggle-knob"></span></span>
      <span class="toggle-state">On</span>
    </button>
  </article>
</section>
<style>
.skeuo-page { background: var(--paper-bg); min-height: 100svh; display: grid; place-items: center;
  font-family: Georgia, 'Times New Roman', serif; color: var(--paper-ink); padding: 32px; }
.paper-card { background: var(--paper-bg); max-width: 380px; padding: 26px 28px; border-radius: var(--skeuo-radius);
  border: 1px solid rgba(43,38,32,.18);
  background-image: repeating-linear-gradient(0deg, var(--paper-fiber) 0 1px, transparent 1px 4px),
                    repeating-linear-gradient(90deg, var(--paper-fiber) 0 1px, transparent 1px 4px);
  box-shadow: 0 1px 2px rgba(43,38,32,.18), 0 8px 24px rgba(43,38,32,.12); }
.paper-card h2 { margin: 0 0 4px; font-size: 24px; letter-spacing: .01em; }
.paper-card p { margin: 0 0 20px; color: #4a443b; }   /* 8.6:1 */
.metal-toggle { display: flex; align-items: center; gap: 16px; background: none; border: 0;
  cursor: pointer; font: inherit; padding: 4px; }
.metal-toggle:focus-visible { outline: 3px solid #1f242c; outline-offset: 4px; border-radius: 6px; }
.toggle-track { width: 84px; height: 38px; border-radius: 999px; position: relative;
  background: linear-gradient(180deg, var(--metal-lo) 0%, var(--metal-mid) 45%, var(--metal-hi) 100%);
  box-shadow: inset 0 2px 4px rgba(20,24,30,.45), inset 0 -1px 0 var(--metal-edge-hi),
              0 1px 0 var(--metal-edge-hi);
  transition: background .2s ease; }
.toggle-knob { position: absolute; top: 3px; left: 3px; width: 32px; height: 32px; border-radius: 50%;
  background: linear-gradient(180deg, #f2f4f7 0%, #c9ced6 55%, #a7adb8 100%);
  box-shadow: inset 0 1px 0 #fff, inset 0 -2px 3px rgba(20,24,30,.3),
              0 2px 5px rgba(20,24,30,.4);
  transition: left .2s cubic-bezier(.2, 0, 0, 1); }
.metal-toggle.is-on .toggle-track {
  background: linear-gradient(180deg, #1f4d2b 0%, #2e7d43 45%, #57a06b 100%); }
.metal-toggle.is-on .toggle-knob { left: 49px; }
.toggle-state { font-family: system-ui, sans-serif; font-weight: 600; font-size: 14px;
  text-transform: uppercase; letter-spacing: .08em; color: var(--metal-text); }
</style>
```

## Material cheat-sheet (one per screen)
| material | gradient recipe | edge treatment |
|---|---|---|
| paper | flat `#f3efe6` + 4px repeating fiber lines at .05 alpha | 1px ink .18 border + soft contact shadow |
| brushed metal | 180deg hi→mid→lo, ≤12% delta + faint 90deg brush lines at .03 | 1px white top / ink .35 bottom, inset depth |
| leather | flat deep hue + feTurbulence grain at .08 (see `surface-textures`) | stitched dashed border inset 8px, .5 alpha |
| glass dial | radial hi center → lo rim + 1px rim light at 10 o'clock | specular arc pseudo-element, no blur needed |

## Compressed reference
| knob | safe range | note |
|---|---|---|
| gradient stops | 2–3, ΔL ≤ 12% | banding = too much |
| machined edge | 1px top light + 1px bottom dark | the single most important detail |
| inner shadow | 2–5px, ink .3–.5 | depth, not grime |
| realistic elements | ONE per screen | the realism hierarchy, non-negotiable |
| grain overlay | ≤ .08 alpha | see `surface-textures` |
| radius | 8–16px (paper/metal) | dials/full circles excepted |

## Common mistakes (✕ hard rules)
- ✕ Two or more competing skeuomorphs in one viewport (leather card + chrome button + glass dial = casino)
- ✕ High-contrast rainbow gradients ("Web 2.0 gloss" — that's the gaudy failure mode)
- ✕ Text on heavy texture (fiber/grain behind body copy; legibility dies first)
- ✕ Realistic rendering without a flat counterpart for reduced-motion/low-power contexts
- ✕ Plastic-looking highlights (big white ellipse at 30% alpha) instead of 1–3px edge lights
- ✕ Skeuomorph by default — if the affordance doesn't map to a physical object, render it flat
- ✕ Skipping 1× DPI testing (1px edges vanish or moiré on standard displays)

## Definition of done
- [ ] One material named and rendered per screen; everything else flat or hint-level
- [ ] Gradient deltas ≤ 12% lightness; no visible banding at 1× DPI
- [ ] Machined edge (1px top light / 1px bottom dark) present on raised metal elements
- [ ] Body text ≥ 4.5:1 on its surface (paper ink 13.9:1 ✓ — texture never sits under text)
- [ ] `:focus-visible` outline present on the interactive skeuomorph
- [ ] Press state physically plausible (knob travels, inset deepens)
- [ ] Reduced-motion fallback tested; layout holds at 320px

## Related paradigms
- `surface-textures` — grain/fiber data-URIs that feed the paper/leather materials
- `material-you-tonal` — pick this instead for dense product UI (skeuo = one accent, not the system)
- `neo-morphism` — competing soft material; never both in one view
- `clay-morphism` — the playful cousin; skeuo is grown-up tactile
- `site-interactions` — skeuo toggles pair with real spring easings and click sounds (audio optional)

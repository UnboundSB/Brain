---
name: Frontend Design
description: Design and build distinctive, production-grade websites and UI — landing pages, portfolios, product sites, web apps. Use when starting any frontend build or redesign, choosing a visual direction, typography, color, layout or spacing, or when the user says "make it look good", "premium", "modern", "clean", "Awwwards-level". Routes to site-themes, scroll-motion, explode-effects, site-interactions, webgl-3d and frontend-effects-catalog.
triggers: [frontend design, build website, make it look good, ui design, landing page, redesign, awwwards, premium website, modern website]
license: MIT
metadata:
  tags: [frontend, design, ui, landing-page, workflow]
---
# Frontend Design

A workflow for producing websites that look deliberately designed — not templated. Pick a direction, build a token system, choose a small number of motion moments, then pass the quality gates.

## Workflow

1. **Read the brief.** Extract: audience, the one action the page should drive (CTA), required content, brand assets, existing stack, performance/mobile constraints, deadline. If something critical is missing ask at most 2–3 questions; otherwise decide, state assumptions in one line, and proceed.
2. **Pick ONE aesthetic direction.** Use `site-themes` (catalog of ~30 directions with palettes, fonts, motion). One dominant style + one or two accents. Write the direction in a code comment/tokens file so later decisions stay consistent.
3. **Define tokens before components.** Colors (OKLCH), type scale, spacing scale, radii, shadows, easing/duration. See `references/design-tokens.md`.
4. **Choose typography deliberately.** Max 2 families (+1 mono). Display: characterful serif/sans; body: highly legible. Fluid `clamp()` sizes, `text-wrap: balance` for headings, comfortable line length (55–75ch).
5. **Compose the layout.** 12-column grid, max width 1200–1440px, generous section rhythm (`clamp(64px, 10vw, 160px)`). Break the grid on purpose (overlap, asymmetry, editorial offsets). Mobile-first; check 360 / 768 / 1280 / 1600.
6. **Plan 3–5 motion moments, not 20.** Typically: hero entrance, reveal-on-scroll for sections, one signature scroll sequence (pin/scrub, explode, 3D), micro-interactions (hover, cursor, buttons), optional page transition. Route each to `scroll-motion`, `explode-effects`, `site-interactions`, `webgl-3d`.
7. **Write real copy and real imagery.** No lorem ipsum, no emoji as icons. Use SVG icons (Lucide/Phosphor/Heroicons), CSS/SVG noise & gradients, or real/generated images with alt text and explicit dimensions.
8. **Cover every state.** default / hover / focus-visible / active / disabled / loading / empty / error. Include form labels, inline validation, and keyboard order.
9. **Run the gates** in `references/launch-checklist.md`: accessibility, performance, responsive, SEO/meta, reduced motion, no-JS fallback.
10. **Verify in a browser.** Build and serve the page, screenshot at mobile and desktop widths, check the console, test keyboard and `prefers-reduced-motion: reduce`. Report what you built, the direction chosen, and anything left as a placeholder.

## Choosing the direction (fast)

| The project is… | Start with |
|---|---|
| Dev tool, API, infra, OSS | Terminal / Hacker, Swiss, Dark Cyberpunk, Monochrome, Blueprint |
| Design studio, portfolio, agency | Editorial, Swiss, Neo-brutalism, Kinetic Typography, Luxury |
| Product / SaaS launch | Bento Grid, Glassmorphism, Aurora, Dark Cyberpunk (subtle), Editorial |
| Fashion / luxury / hotel / restaurant | Luxury, Editorial, Art Deco, Japanese Minimal, Organic |
| Consumer app / playful brand | Claymorphism, Maximalism, Y2K, Memphis, Neo-brutalism |
| Fintech / Web3 / AI | Aurora, Glassmorphism, Web3/Futuristic, Bento, Monochrome |
| Culture / music / events | Brutalist/Zine, Vaporwave, Risograph, Kinetic Typography, Maximalism |
| Docs / blog / knowledge | Minimal Swiss, Academic/Library, Editorial, Terminal |

Full descriptions, palettes and font pairings: `site-themes`.

## Anti-slop rules

- No default "centered hero + purple gradient + two buttons + three identical feature cards" unless the brief truly calls for it.
- No purple-blue gradient on everything; pick colors from the theme, use one accent with restraint.
- Avoid pure `#000` and `#fff`; tint neutrals toward the theme hue.
- No generic Inter/Roboto default when a more characterful pairing fits; if the stack already uses Tailwind/shadcn, restyle the tokens so it doesn't look stock.
- No uniform `border-radius: 9999px` pills on every element, no identical card grids without variation, no endless emoji icons.
- Contrast rules: ≥ 4.5:1 body text, ≥ 3:1 large text/UI. Muted text still readable.
- Motion must have a job. No animation purely because a library was installed. Every motion respects `prefers-reduced-motion`.
- Images need meaningful `alt`, width/height, `loading="lazy"` below the fold, and a sized placeholder to prevent layout shift.
- Do not hide content until JS runs. Initial states should be set by animation code (`gsap.from(...)`, `opacity` only applied after JS loads), not in CSS.

## Stack defaults (adapt to the project)

- **Static / marketing site:** HTML + CSS (custom properties, `clamp()`, grid) + a little vanilla JS; add GSAP + Lenis only when motion needs it, via CDN or Vite.
- **React / Next / Vite app:** React + Tailwind or CSS Modules, tokens as CSS variables, Motion (`motion/react`) or GSAP for animation, Three.js/R3F only for a real 3D moment.
- **Content site:** Astro or Next MDX, component islands, image optimization, font subsetting (`font-display: swap`).
- **No-build prototypes:** single `index.html`, ES modules, CDN imports (esm.sh / jsDelivr) — fine for demos and skills examples.

## Performance budget

- LCP < 2.5s, CLS < 0.1, INP < 200ms; page JS for a marketing site ideally < 150KB gzipped before heavy 3D.
- Animate `transform` and `opacity` only (plus `filter`/`clip-path` carefully). Use `will-change` sparingly and remove it when not animating.
- Preload the hero image (`fetchpriority="high"`), lazy-load everything below the fold, `content-visibility: auto` on long sections.
- Dynamic-import animation/WebGL libraries after first paint or on intersection; never block the hero on a 500KB JS bundle.
- Fonts: max 2 families, subset to Latin, preconnect to the font host, `size-adjust`/fallbacks to reduce layout shift.

## Deliverables checklist

- [ ] Direction + token file (colors, type, spacing, radii, motion) in code
- [ ] Responsive at 360 / 768 / 1280 / 1600, no horizontal overflow
- [ ] Keyboard & screen-reader basics: landmarks, headings in order, focus-visible, labels, alt text
- [ ] Motion respects `prefers-reduced-motion`; content readable without JS
- [ ] Forms validated with clear error text; states styled
- [ ] Metadata: `<title>`, meta description, OG/Twitter image, favicon, theme-color, lang
- [ ] Build passes; no console errors; screenshots inspected

## Related skills

- `site-themes` — pick the visual direction, palettes, font pairings.
- `scroll-motion` — reveals, pins, scrub, parallax, horizontal scroll, Lenis + GSAP.
- `explode-effects` — exploded-view scroll, text explosion, particle bursts, shatter.
- `site-interactions` — cursor, hover, text effects, marquees, page transitions.
- `webgl-3d` — Three.js/R3F scenes, shader backgrounds, 3D product views.
- `frontend-effects-catalog` — libraries, component collections, galleries, index of named effects.

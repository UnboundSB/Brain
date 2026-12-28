---
name: Site Themes & Visual Styles
description: Catalog of site themes and visual aesthetics with palettes, fonts, surfaces, motion and do/don'ts — glassmorphism, neo-brutalism, bento grid, aurora, kinetic typography, Y2K, claymorphism, Swiss/International, editorial, luxury, retro-futurism, dark cyberpunk, monochrome, terminal, vaporwave, memphis, risograph, collage/zine, organic, Japanese minimal, maximalism, Bauhaus, Art Deco, blueprint, web3, pixel art, dark academia. Use when choosing or applying a visual style, picking colors/fonts, or when the user names a style or says "theme", "aesthetic", "vibe", "look".
triggers: [site theme, visual style, aesthetic, look and feel, color palette, font pairing, design system, glassmorphism, neo-brutalism, bento grid, editorial, swiss design]
license: MIT
metadata:
  tags: [frontend, design, themes, aesthetics, css]
---
# Site Themes & Visual Styles

Pick **one** dominant direction from the catalog, apply it consistently through tokens, and add at most one or two accents. A coherent theme beats a collage of trendy effects.

## How to choose

1. **Match audience + product truth.** Luxury hospitality ≠ Y2K. Dev tools ≠ claymorphism (usually). Fintech ≠ Memphis unless the brand is playful.
2. **Check the content shape.** Image-heavy portfolios suit Editorial/Luxury/Collage; data/product features suit Bento/Swiss/Monochrome; 3D product shots suit Aurora/Cyberpunk/Web3.
3. **Choose a light/dark posture.** Some themes are dark-native (Cyberpunk, Terminal, Web3, Vaporwave), some light-native (Swiss, Editorial, Risograph, Blueprint), most adapt.
4. **Commit.** Use the theme's characteristic typography, color restraint, border/shadow language, texture and motion tempo everywhere. Don't mix more than two families.

Quick chooser:

| Brief | Theme(s) |
|---|---|
| Dev tool / API / infra / OSS | Terminal / Hacker, Swiss, Blueprint, Dark Cyberpunk, Monochrome |
| Design studio / portfolio / agency | Editorial, Swiss, Neo-brutalism, Kinetic Typography, Luxury |
| Product / SaaS launch | Bento Grid, Aurora, Glassmorphism, Dark Cyberpunk (subtle), Web3 |
| Fashion / hotel / restaurant / jewelry | Luxury, Editorial, Art Deco, Japanese Minimal, Organic |
| Consumer app / playful brand | Claymorphism, Maximalism, Y2K, Memphis, Neo-brutalism |
| AI company / fintech / web3 | Aurora, Glassmorphism, Web3/Futuristic, Bento, Monochrome |
| Music / events / culture / zine | Vaporwave, Risograph, Zine/Punk, Kinetic Typography, Maximalism |
| Blog / docs / knowledge base | Minimal Swiss, Editorial, Academic/Library, Terminal |

## The catalog (32 directions)

Full specs (vibe, palette, type, surfaces, signature elements, motion, best for, avoid) are in [`references/themes.md`](references/themes.md). Copy-paste OKLCH tokens for ~20 of them are in [`references/palettes.css`](references/palettes.css).

| # | Theme | One-line signature |
|---|---|---|
| 01 | Minimal Swiss / International | Grid, Helvetica-ish grotesk, huge type, one red accent, asymmetric whitespace |
| 02 | Editorial / Magazine | Serif display + sans body, columns, pull quotes, rules, oversized numbers |
| 03 | Luxury / Quiet Elegance | Warm neutrals, fine serif, hairline borders, slow fades, gold/hardware accent |
| 04 | Glassmorphism | Translucent blurred cards, inner highlights, colorful gradient backdrop |
| 05 | Aurora / Mesh Gradient | Slow-moving color blobs, grain, dark or light canvas, sparse white type |
| 06 | Neo-brutalism | Thick black borders, hard offset shadows, clashing saturated blocks, raw type |
| 07 | Bento Grid | Modular rounded tiles of varied size, icons/screenshots, tidy gaps |
| 08 | Kinetic Typography | Type as the hero image — giant words, marquees, split/flip/scroll text |
| 09 | Y2K / Frutiger Aero | Chrome, gloss, bubbles, early-2000s gradients, pixel/techno type |
| 10 | Vaporwave / Synthwave | Neon pink/cyan, sunset grids, chrome, glows, retro Japanese signage |
| 11 | Retro-futurism / Space Age | 60s–70s vision of the future: rounded shapes, orange/cream, NASA-punk |
| 12 | Dark Cyberpunk / Tech Noir | Near-black, neon cyan/magenta, scanlines/glitch, mono labels, HUD details |
| 13 | Terminal / Hacker | Monospace everything, green/amber on black, ASCII, blinking cursor, prompt UI |
| 14 | Monochrome | Black/white only, contrast through scale, weight, texture and photography |
| 15 | Risograph / Print Misprint | 2–3 spot inks, multiply overlap, halftone/grain, slight misregistration |
| 16 | Collage / Zine / Punk | Torn edges, tape, photocopy grain, cut-out type, raw energy |
| 17 | Memphis / 80s Postmodern | Squiggles, confetti shapes, primary + pastel clashes, playful geometry |
| 18 | Claymorphism / Soft 3D | Puffy rounded shapes, inner highlights + soft shadows, candy colors |
| 19 | Skeuomorphism (modern) | Realistic material/controls (leather, paper, metal) with modern layout |
| 20 | Flat / Material You | Bold flat shapes, expressive dynamic color, large radii, tonal surfaces |
| 21 | Neumorphism | Soft extruded shapes from the background (use sparingly, strong contrast) |
| 22 | Scandinavian / Nordic Calm | Off-white, soft gray, pale wood/blue, generous whitespace, quiet sans |
| 23 | Japanese Minimal / Ma | Asymmetric negative space ("ma"), restrained palette, one red seal accent |
| 24 | Organic / Biophilic / Earthy | Sand, clay, moss, paper texture, organic blob masks, serif/rounded type |
| 25 | Maximalism / Dopamine | Layered color, stickers, patterns, dense type — controlled chaos |
| 26 | Bauhaus / Geometric Modernism | Primary colors, circles/triangles/bars, function-first grid, bold sans |
| 27 | Art Deco / Gatsby | Symmetry, metallic gold, geometric fans/sunbursts, high-contrast display serif |
| 28 | Blueprint / Technical | Blueprint blue or off-white grid paper, mono labels, dimension lines, diagrams |
| 29 | Academic / Dark Academia | Library browns/oxblood, serif, footnotes, ruled lines, archival imagery |
| 30 | Web3 / Futuristic | Chrome/iridescent gradients, isometric 3D, glass + glow, mono labels |
| 31 | Pixel Art / 8-bit | Pixel fonts/sprites, hard edges, limited palette, CRT scanline option |
| 32 | Corporate Memphis (dated) | Flat blob people, abstract limbs — generally avoid unless ironic; note in brief |

## Applying a theme

- **Tokens first:** set `--bg`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--accent-2`, font families, radii, shadow style, and motion tempo. See `frontend-design/references/design-tokens.md`.
- **Type pairing:** one display + one body (+ optional mono for labels). Characterful display only for headings; keep body neutral and readable.
- **Texture:** grain via inline SVG `feTurbulence` data-URI or CSS `radial-gradient` dots; paper textures subtle (opacity 0.04–0.12). Don't stack multiple texture overlays.
- **Borders & shadows:** pick the theme's language — glass (translucent + inset highlight), brutalist (2–4px black + hard offset), luxury (hairlines + soft shadow), Swiss (rules only, no shadows), clay (double inset shadows + big radius).
- **Motion tempo:** Swiss/Editorial/Luxury = slow, restrained, few fades; Cyberpunk/Kinetic/Maximalism = faster, more expressive; Terminal = typewriter/steps; Organic = slow ease.
- **Iconography:** line icons (Lucide) for product/Swiss; bold filled for playful; none/unicode glyphs for terminal; custom SVG marks for brutalist/editorial.
- **Photography:** duotone + grain for Editorial/Risograph; desaturated for Luxury; high-contrast cutouts for Brutalist; screenshots in device frames for Bento; abstract 3D for Web3.

## Mixing rules

- One dominant theme (≈80% of visual decisions) + one accent theme (≈20%): e.g. Swiss layout + glass cards on hero; Editorial type + neo-brutalist buttons; Cyberpunk palette + Bento structure.
- Never combine two strong texture/shadow languages at full strength (glass + hard brutalist shadows everywhere = mud).
- Match motion to the dominant theme; the accent theme can add one signature effect (`explode-effects`, `scroll-motion`, `webgl-3d`).

## Avoid

- Theme soup: changing style per section.
- Trend cosplay without function: glass cards with unreadable text, dark-mode neon on a medical site, pixel fonts for body copy.
- Copying a well-known site's exact look; borrow the *system*, not the brand.
- Purple gradients as a substitute for a theme.

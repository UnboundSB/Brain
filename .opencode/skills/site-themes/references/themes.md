# Theme catalog — 32 visual directions

Each entry: **vibe**, **palette**, **type**, **surfaces/shapes**, **signature elements**, **motion**, **best for**, **avoid**. Hex/OKLCH values are starting points — tune with `frontend-design` tokens and verify contrast.

---

### 01 · Minimal Swiss / International Typographic
- **Vibe:** objective, grid-driven, confident, gallery-like. Nothing decorative that doesn't aid hierarchy.
- **Palette:** off-white `#F5F3EE` / near-black `#141414`, one signal accent (red `#E0311B`, or cobalt `#1F4FE0`). No gradients.
- **Type:** Helvetica Now / Neue Haas / Inter Tight / "Archivo" for display, system or same family for body; tight tracking on huge headings (clamp hero 72–160px), small caps/labels 11–12px uppercase.
- **Surfaces:** flat; 1px rules and grid lines; no shadows or radius (or 0–2px).
- **Signature:** asymmetric 12-col compositions, huge numbers/indices, generous white space, image + type columns, left-aligned everything, visible baseline rhythm.
- **Motion:** restrained fades/slides 300–500ms, text mask reveals, a single horizontal marquee maybe. No bounce.
- **Best for:** studios, architecture, portfolios, cultural institutions, docs, B2B that wants authority.
- **Avoid:** centered everything, soft drop shadows, too many accent colors, low-contrast gray type.

### 02 · Editorial / Magazine
- **Vibe:** story-driven, literary, tactile, feature journalism or print magazine translated to web.
- **Palette:** paper `#F7F2E9` / ink `#1B1A17`, warm gray `#8A857B`, accent oxblood `#7A2E1E` or forest `#244B3A`.
- **Type:** high-contrast serif display (Fraunces, Playfair Display, Canela-like, Newsreader) + neutral sans body (Söhne-like, Inter, Source Sans 3) + italic captions; drop caps optional.
- **Surfaces:** paper texture (very subtle), thin rules, column borders, rectangular images with captions beneath.
- **Signature:** pull quotes, drop caps, article numbers, multi-column text (≥ 3 cols on wide), asymmetric hero with oversized headline overlapping image, footnotes/marginalia.
- **Motion:** gentle reveal on scroll, image clip/zoom-in on entry, letter-by-letter or line-mask headline (tasteful).
- **Best for:** media, blogs, newsletters, agency case studies, restaurants, portfolios with long-form copy.
- **Avoid:** serif body at tiny sizes, centered everything, glossy gradients.

### 03 · Luxury / Quiet Elegance
- **Vibe:** understated, expensive, calm, slow. Confidence through restraint.
- **Palette:** ivory/cream `#F4EFE6`, warm black `#1C1A17`, taupe `#B8AC9B`, champagne/gold hairline `#B79A5B`; or deep emerald/oxblood/bordeaux for accents.
- **Type:** refined serif display (Cormorant Garamond, Italiana, Didot-like) with wide tracking on uppercase labels; body light sans (Jost, Montserrat at 300) or understated serif.
- **Surfaces:** hairline borders (0.5–1px, low-contrast), large rectangular full-bleed photography, generous empty space, no heavy shadows.
- **Signature:** slow fade/zoom imagery (Ken Burns), letter-spaced small caps, thin dividers, centered sparingly for hero only, gold monogram/crest.
- **Motion:** slow (700–1200ms), ease-out fades, subtle parallax, image scale 1.05→1 on reveal. No bounce, no spin.
- **Best for:** hotels, jewelry, fashion, private banking, fine dining, premium real estate.
- **Avoid:** neon accents, playful illustration, thick borders, busy layouts, stock photos of "handshakes".

### 04 · Glassmorphism
- **Vibe:** frosted, layered, modern, atmospheric; content floats over a colorful backdrop.
- **Palette:** deep saturated backdrop (violet/blue/teal mesh gradient) with `rgba(255,255,255,0.08–0.2)` glass, `1px solid rgba(255,255,255,0.25)` border, white text. Light variant on pastel gradients with dark text.
- **Type:** clean geometric sans (Inter, Sora, Manrope, Space Grotesk) — medium weights, good tracking.
- **Surfaces:** `backdrop-filter: blur(16–28px) saturate(140%)`; inner top highlight via `inset 0 1px 0 rgba(255,255,255,.35)`; soft outer shadow; radius 16–28px.
- **Signature:** floating nav pill, glass cards over animated aurora blobs, translucent stat panels, glass modal/drawer.
- **Motion:** backdrop blobs move slowly (20–40s loops), cards lift 4–8px on hover, content reveals with blur→clear.
- **Best for:** SaaS/analytics/AI product heroes, dashboards, event apps, music apps.
- **Avoid:** placing body text over high-contrast busy backgrounds without a scrim; blurring full-screen scrolling layers (performance); stacking glass on glass on glass; low-contrast white text.

### 05 · Aurora / Mesh Gradient
- **Vibe:** atmospheric, futuristic, calm, premium tech.
- **Palette:** near-black indigo `#080B1F` with aurora blobs (teal `#22D3EE`, violet `#8B5CF6`, magenta `#F472B6`, lime `#A3E635`); light variant on `#F8FAFC` with soft pastel blobs.
- **Type:** modern geometric/grotesk (Space Grotesk, Sora, General Sans), light-to-medium weights for large headings, mono micro-labels.
- **Surfaces:** blurred radial gradients (blur 80–140px), grain overlay 4–8%, dark glass cards sparingly.
- **Signature:** animated gradient mesh hero, glowing orb, gradient text (sparingly), noise grain, fine grid lines.
- **Motion:** slow drifting blobs (`transform` + keyframes 20–40s), parallax star dust, gentle scroll fade.
- **Best for:** AI/dev tools, fintech, web3, product launches, hero sections.
- **Avoid:** applying aurora to every section; gradient text everywhere; muddy opposite colors mixing to gray (use `mix-blend-mode` carefully).

### 06 · Neo-brutalism
- **Vibe:** loud, raw, opinionated, internet-native; anti-polish as a statement.
- **Palette:** saturated clashing blocks — yellow `#FFD43B`, hot pink `#FF5CA8`, electric blue `#3A6BFF`, lime `#B8F23A`, lavender `#C4A1FF` on cream `#FBF6E9` or black; always with black borders.
- **Type:** raw/expressive display (Archivo Black, Space Grotesk Bold, Bricolage Grotesque) + simple body; big, uppercase, tight.
- **Surfaces:** 2–4px solid black borders, hard offset shadows (`6px 6px 0 #000`), 0–8px radius (or sharp), overlapping blocks, sticker badges, visible grid.
- **Signature:** rotated stickers, outlined display type, marquees, arrows, "click me" cursors, exposed layout structure, emoji sparingly.
- **Motion:** snappy (120–250ms), shadow offset shift on hover (`translate(-3px,-3px)` + bigger shadow), marquee ticker, quick stagger.
- **Best for:** creative agencies, indie products, events, newsletters, personal sites, playful consumer brands.
- **Avoid:** using it for serious enterprise/health/finance; unreadable contrast combinations; border thickness inconsistency; too many rotated elements hurting readability.

### 07 · Bento Grid
- **Vibe:** organized, modular, product-led, Apple/Linear-era clarity.
- **Palette:** dark `#0D0D10` + `#18181D` tiles with white/gray text, or light `#F5F5F3` with white tiles; one accent color for icons/highlights.
- **Type:** clean grotesk (Inter, Geist, Plus Jakarta Sans); headings semibold 24–40px, labels 12–13px.
- **Surfaces:** tiles with 1px subtle border, radius 18–28px, soft inner gradients, mini screenshots / charts / illustrations inside tiles.
- **Signature:** 6–9 tiles of varied spans (2×2, 2×1, 1×1) on a 12-col grid with equal gaps (12–20px); each tile communicates one feature with a visual; subtle spotlight hover.
- **Motion:** tiles reveal on scroll with small stagger; hover lifts + border glow; inside-tile animations loop gently.
- **Best for:** product features, SaaS landing pages, app showcases, pricing overview, dashboards.
- **Avoid:** tiles without visuals (text-only bento is just cards); unequal gaps; making every tile the same size.

### 08 · Kinetic Typography
- **Vibe:** type as the hero — bold, motion-led, editorial-meets-motion-design.
- **Palette:** any; often high-contrast monochrome + one accent so the type does the talking.
- **Type:** variable/display fonts with personality (Bricolage Grotesque, Anton, Unbounded, Syne, Instrument Serif italic, Monument-like), combined with a quiet body sans.
- **Surfaces:** minimal — the typography is the visual.
- **Signature:** giant marquee/scrolling words, text on path, split-character stagger, text masking images/video, variable font-weight animation on scroll, outlined + filled type overlap, rotating badges, word swap animations.
- **Motion:** the core of the design: 300–900ms staggers, mask reveals, marquee loops (pausable, reduced-motion fallback), scroll-scrubbed type.
- **Best for:** portfolios, studio sites, music/events, hero sections, brand statements.
- **Avoid:** unreadable body type; too many different display fonts; motion without reduced-motion handling; layout shift from web fonts (preload + metric fallbacks).

### 09 · Y2K / Frutiger Aero
- **Vibe:** early-2000s optimism: glossy, chrome, bubbly, slightly chaotic, playful nostalgia.
- **Palette:** sky blue/teal gradients, glossy white, lime green, silver chrome, bubblegum pink, translucent aqua.
- **Type:** techno/wide display (Orbitron, Michroma, Rubik Glitch for accents) + pixel or clean sans body; beveled buttons.
- **Surfaces:** glassy aqua buttons with top highlights, chrome gradients (`linear-gradient` multi-stop), glossy orbs/bubbles, drop shadows with glow, rounded everything.
- **Signature:** floating bubbles, chrome 3D blobs, glossy icons, grass/water desktop imagery, pixel cursor, "Windows XP" style window chrome (if nostalgic), star sparkles.
- **Motion:** bouncy pop-in, bubbles floating, chrome shimmer looping, elastic hovers.
- **Best for:** music/event microsites, playful portfolios, fashion drops, youth brands, retro-tech demos.
- **Avoid:** long body copy in techno fonts; unreadable chrome-on-chrome; if the brand must feel trustworthy/enterprise, skip.

### 10 · Vaporwave / Synthwave
- **Vibe:** neon nostalgia, 80s arcade/sunset, dreamy or aggressive depending on palette.
- **Palette:** near-black purple `#12002B`, neon pink `#FF2E97`, cyan `#00E5FF`, violet `#7B2FF7`, sunset orange `#FF8A3D`; glowing gradients.
- **Type:** chrome/retro display (Monoton, Audiowide, Yellowtail for script accents) + mono or clean sans body; Japanese katakana accents optional.
- **Surfaces:** glowing borders, neon grid floor (perspective CSS), scanlines, VHS grain, CRT vignette.
- **Signature:** perspective grid horizon, glowing sun with horizontal slices, neon outline text, palm silhouettes, glitchy chrome titles.
- **Motion:** slow neon pulsing, grid scrolling toward viewer, flicker/glitch (sparingly), neon glow on hover, synthwave marquee.
- **Best for:** music, gaming, events, crypto/NFT (if fitting), retro-themed landing pages.
- **Avoid:** using neon on white backgrounds; too many glow colors causing blur; readability of pink-on-cyan.

### 11 · Retro-futurism / Space Age
- **Vibe:** 1960s–70s optimistic future: NASA-punk, rounded shapes, warm creams with bold orange and deep blue.
- **Palette:** cream `#F2E8D5`, burnt orange `#E25822`, mustard `#E3A72F`, deep navy `#12263F`, olive `#5C6B3C`.
- **Type:** rounded/futuristic retro display (Righteous, Space Grotesk, Modak-like bubble) + friendly sans body; uppercase technical labels.
- **Surfaces:** pill shapes, rounded capsules, thick outlines, flat color with subtle grain, starbursts.
- **Signature:** retro rockets/planets SVG, orbit diagrams, rounded window frames, badges/patches, checkered or dotted patterns.
- **Motion:** orbital loops, slow rotating badges, slide-in panels, countdown/odometer numbers.
- **Best for:** games, quirky products, events, educational, coffee/consumer brands wanting warmth+optimism.
- **Avoid:** looking childish unintentionally; mixing with cyberpunk neon.

### 12 · Dark Cyberpunk / Tech Noir
- **Vibe:** high-tech, nocturnal, edgy, hacker-luxury; dense HUD detail.
- **Palette:** `#05070A` background, `#0E141B` panels, neon cyan `#00F0FF`, magenta `#FF2E88`, acid green `#B6FF3B`, amber `#FFB800`; off-white text `#E6EDF3`.
- **Type:** mono for labels/UI (JetBrains Mono, IBM Plex Mono), condensed/wide sans or techno display for headings; glitch accents only in headings.
- **Surfaces:** thin glowing borders, corner brackets, scanlines, HUD grids, clipped/chamfered corners (`clip-path`), noise + vignette.
- **Signature:** terminal panels, status readouts, glitch text, animated scanlines, data streams, neon underlines, mouse-follow glow.
- **Motion:** glitch/flicker on headings, typing effects, fast snappy hovers, HUD boot-up sequences, scrolling tickers.
- **Best for:** gaming, cybersecurity, dev tools, AI infra, esports, Web3.
- **Avoid:** glitch effects on body text; overusing magenta+cyan outlines; total darkness without contrast hierarchy; heavy blur + neon on low-end GPUs.

### 13 · Terminal / Hacker
- **Vibe:** raw CLI, utilitarian, geeky, honest; everything looks like a shell session.
- **Palette:** black `#0A0A0A` / `#0C120C`, phosphor green `#33FF66` or amber `#FFB000`, dim gray `#7A8A7A`; optional white. Light "paper terminal" variant: `#F4F4EE` + `#1A1A1A`.
- **Type:** monospace only (JetBrains Mono, IBM Plex Mono, Berkeley Mono-like, Fira Code). Sizes 13–16px UI, larger for hero ASCII.
- **Surfaces:** flat, 1px hairline borders in green/gray, box-drawing characters (┌─┐│└┘), no radius, optional CRT scanlines/flicker (very subtle).
- **Signature:** prompt lines (`$ `, `> `), blinking block cursor, ASCII-art logo, command-palette UI, status bar, syntax-highlighted code blocks, boot logs, `[ OK ]` badges.
- **Motion:** typewriter/steps, blinking cursor, line-by-line output reveal, no easing flourishes.
- **Best for:** developer tools, OSS projects, CLI products, APIs, hacker/security brands, personal dev blogs.
- **Avoid:** monospace for long paragraphs; illegible green-on-black low contrast (keep ≥ 4.5:1); fake terminal gimmicks that hide real navigation.

### 14 · Monochrome
- **Vibe:** graphic, confident, timeless; photographic or typographic impact without color.
- **Palette:** black `#0A0A0A`, white `#FAFAFA`, grays; optionally one tiny accent for links/status only.
- **Type:** strong display (serif or grotesk) with dramatic scale contrast; body neutral.
- **Surfaces:** flat, high-contrast imagery in B&W, thin rules, large negative space; shadows soft or none.
- **Signature:** oversized numerals, duotone/black-and-white photography, oversized quotes, inverted sections, thin grid lines.
- **Motion:** simple, elegant fades/slides; hover inverts colors; cursor differences in grayscale.
- **Best for:** portfolios, photographers, architecture, agencies, editorial, luxury-adjacent.
- **Avoid:** flat gray-on-gray; losing all hierarchy; making every section identical.

### 15 · Risograph / Print Misprint
- **Vibe:** indie print shop, hand-made, playful, analog warmth with limited inks.
- **Palette:** paper `#F6F1E4` with 2–3 spot inks: fluorescent pink `#FF48B0`, blue `#0078BF`, yellow `#FFE800`, teal `#00838A`, black.
- **Type:** quirky serif/grotesk + hand-drawn or marker accents; all-caps condensed labels.
- **Surfaces:** ink layers with `mix-blend-mode: multiply`, deliberate 1–3px misregistration offsets, halftone dot patterns, grain/noise.
- **Signature:** overlapping colored shapes, halftone photos, rough stamps, handwritten notes, zine grid layouts, photocopy textures.
- **Motion:** frame-by-frame/flicker steps, sticker rotations, playful bounces, paper-unfold reveals.
- **Best for:** indie brands, cultural events, albums, food/coffee, community projects, creative portfolios.
- **Avoid:** crisp corporate polish expectations; too much misregistration hurting legibility; more than 3 inks.

### 16 · Collage / Zine / Punk
- **Vibe:** DIY, cut-and-paste, rebellious, expressive, texture-rich.
- **Palette:** newsprint `#EDE6D6`, black, red, plus random cutout color pops.
- **Type:** mixed cut-out typefaces, ransom-note headlines (use 2–3 max), condensed sans body, sharpie annotations.
- **Surfaces:** torn paper edges, tape strips, staples, photocopy grain, rotated photos with white borders, halftone.
- **Signature:** masking-tape labels, circled words, arrows, scribbles, sticker overlays, black bar redactions, mixed photo/illustration.
- **Motion:** snappy rotate/slide, paper tear reveals (`clip-path`), sticker pop-ins, marquee.
- **Best for:** music, skate, zines, indie events, provocative campaigns, personal creative sites.
- **Avoid:** hurting readability; accessibility contrast; using for trust-sensitive products.

### 17 · Memphis / 80s Postmodern
- **Vibe:** playful, loud, geometric, nostalgic 80s design school.
- **Palette:** pastel pink `#FFA6C9`, mint `#7CE0C3`, yellow `#FFD93D`, cobalt `#2D5BFF`, black squiggles; cream background.
- **Type:** bold geometric sans (Poppins, Archivo Black) + quirky display for accents.
- **Surfaces:** squiggle lines, zigzags, dots, triangles, confetti shapes scattered as background patterns; thick outlines; offset shapes.
- **Signature:** abstract shape clusters, terrazzo-ish patterns, playful blob characters, sticker badges, bold dividers.
- **Motion:** bouncy/elastic animations, shapes drifting/rotating slowly, hover jiggle.
- **Best for:** kids, education, events, playful consumer brands, retro parties.
- **Avoid:** visual chaos crowding content; using it for serious B2B.

### 18 · Claymorphism / Soft 3D
- **Vibe:** friendly, tactile, candy-like, approachable; elements look like soft clay.
- **Palette:** bright pastel backgrounds (lavender `#E9E4FF`, mint `#DDF7EE`, peach `#FFE8D9`) with saturated clay elements (violet, coral, teal); soft gradients.
- **Type:** rounded geometric sans (Nunito, Baloo 2, Quicksand, Fredoka) for headings; clean rounded body.
- **Surfaces:** large radius (24–40px), inner highlights (`inset 0 -6px 12px rgba(0,0,0,.12)`, `inset 0 6px 12px rgba(255,255,255,.6)`), soft colored drop shadows (`0 20px 30px -10px rgba(90,60,180,.3)`).
- **Signature:** puffy 3D icons, chunky buttons that press down on click, floating blobs, friendly mascots, progress bars shaped like capsules.
- **Motion:** springy press/scale (`scale(0.96)` active), floating bob, pop-in with overshoot, soft spring hovers.
- **Best for:** consumer apps, kids/family, health & wellness, education, onboarding flows.
- **Avoid:** enterprise/security vibes; too many puffy elements causing visual noise; low contrast pastel-on-pastel text.

### 19 · Skeuomorphism (modern revival)
- **Vibe:** tactile, familiar, physical objects and materials done with restraint (not 2010-era gloss).
- **Palette:** material-driven — wood, leather, paper, brushed metal, dark slate, warm cream; realistic shading.
- **Type:** classic/editorial serif or clean humanist sans; embossed labels sparingly.
- **Surfaces:** fine gradients + noise for material, realistic 1px highlights, inset shadows for wells, beveled knobs/toggles, stitched leather panels.
- **Signature:** switches/toggles that feel physical, dials, paper notes, tabs, index cards, embossed buttons, realistic desk scenes.
- **Motion:** physical easing — switches snap, knobs rotate with inertia, pages turn, cards flip.
- **Best for:** productivity/notes apps, audio/music tools, calculators, watches, retro hardware brands, premium craft products.
- **Avoid:** full glossy 2010 look; textures that fight legibility; performance-heavy image slices.

### 20 · Flat / Material You
- **Vibe:** clean, colorful, accessible, product-first; expressive shapes with flat depth.
- **Palette:** tonal palettes derived from one seed color — light pastel containers + saturated primary + dark on-surface; dynamic color (user-themeable).
- **Type:** Roboto Flex / Inter / Plus Jakarta Sans; clear hierarchy, medium weights.
- **Surfaces:** filled tonal cards (no borders/shadows or very soft), large radii (16–28px), pill buttons, FABs, bottom sheets.
- **Signature:** large rounded shapes, tonal color blocks, expressive iconography, state layers (hover overlay), cards with soft elevation.
- **Motion:** Material easing (emphasized: `cubic-bezier(0.2, 0, 0, 1)`), container transforms, ripple feedback, shared-axis transitions.
- **Best for:** Android/web apps, dashboards, SaaS tools, accessible consumer products.
- **Avoid:** mixing with brutalist hard shadows; using stock blue everywhere without a seed palette.

### 21 · Neumorphism (use sparingly)
- **Vibe:** soft, embedded/extruded UI elements that appear pressed out of the background.
- **Palette:** single low-contrast surface color (light gray `#E0E5EC` or dark `#2A2D32`) + one strong accent.
- **Type:** clean sans; dark gray text on light surface (ensure contrast).
- **Surfaces:** dual shadows — light top-left + dark bottom-right; `border-radius: 16–24px`; same background as page or close to it.
- **Signature:** soft extruded toggles, knobs, tiles; pressed state = inset shadow.
- **Motion:** gentle press-inset, slow glows, soft state change.
- **Best for:** small accent controls (audio players, toggles, smart-home widgets), concept pieces, novelty landing pages.
- **Avoid:** body text in low-contrast gray; large forms with invisible boundaries; relying on shadows alone for affordance (always add focus rings, borders, or labels).

### 22 · Scandinavian / Nordic Calm
- **Vibe:** calm, functional, natural, airy, human; "hygge" warmth with restraint.
- **Palette:** off-white `#FAF8F4`, warm gray `#E7E3DC`, charcoal `#2B2A26`, pale blue `#A9C4D4`, sage `#9DB09A`, pale wood `#D9B98C`.
- **Type:** humanist sans (Outfit, Figtree, "Instrument Sans") or soft serif for headings; modest sizes, generous line-height.
- **Surfaces:** flat with soft radius (8–16px), no heavy shadows, hairline dividers, lots of whitespace, natural photography.
- **Signature:** simple iconography, quiet grids, wood/linen textures subtle, plants/nature photos, calm color blocks.
- **Motion:** slow gentle fades, small translate distances (8–16px), no flashy effects.
- **Best for:** home/lifestyle brands, furniture, wellness, agencies, blogs, public sector.
- **Avoid:** cold clinical gray; too many accent colors; over-animating a calm brand.

### 23 · Japanese Minimal / Ma
- **Vibe:** zen, spacious, poised; negative space ("ma") is an active element.
- **Palette:** washi white `#F7F5F0`, sumi ink `#1D1D1B`, muted natural tones (indigo `#2E4057`, moss, clay), single vermilion seal accent `#C8372D`.
- **Type:** refined serif/mincho-like display (Noto Serif JP, Shippori Mincho, or an elegant Latin serif) + light sans body; vertical text (`writing-mode: vertical-rl`) as an accent.
- **Surfaces:** paper/rice texture subtle, thin ink-like lines, lots of empty space, off-center elements.
- **Signature:** asymmetric compositions, one focal image, a red seal/stamp, haiku-length copy, ink brush divider, subtle seasonal motifs.
- **Motion:** very slow, few movements; fade-in with slight upward drift; ink-bleed reveal; soft hover.
- **Best for:** restaurants, tea/ceramics/crafts, ryokan/hospitality, galleries, meditation/wellness.
- **Avoid:** cluttering with too many elements; using the style as a shallow "exotic" veneer; tiny low-contrast text.

### 24 · Organic / Biophilic / Earthy
- **Vibe:** grounded, warm, sustainable, human, hand-made.
- **Palette:** sand `#E9DFCF`, clay `#C77B5A`, terracotta `#A9553A`, moss/olive `#6B7F4B`, forest `#2F4A3A`, cream `#FAF5EC`, charcoal brown `#2E2A24`.
- **Type:** warm serif (Fraunces soft, Lora, Recoleta-like) + rounded humanist sans; hand-drawn accents.
- **Surfaces:** organic blob masks (`border-radius: 60% 40% 55% 45% / ...` or SVG paths), paper/linen grain, soft shadows, thick warm borders, rounded corners.
- **Signature:** blob image masks, leaf/branch line illustrations, hand-drawn arrows, paper-cut layers, earthy photography (soil, plants, hands, food).
- **Motion:** slow breathing scale, blob morph, gentle sway; growth-style reveals (clip-path upward).
- **Best for:** sustainability, food/organic products, skincare, wellness, farm-to-table, ceramics.
- **Avoid:** greenwashing clichés if the brand isn't actually sustainable; illegible script fonts; overly saccharine illustrations.

### 25 · Maximalism / Dopamine
- **Vibe:** joyful, dense, sensory, unapologetically colorful; controlled exuberance.
- **Palette:** 4–6 saturated hues (fuchsia, tangerine, lime, cobalt, butter yellow, grape) balanced on a warm base; lots of contrast.
- **Type:** expressive display mixes (chunky serif + condensed sans + script accent), oversized sizes, layering.
- **Surfaces:** patterns (stripes, dots, checkerboard, flowers), stickers, squiggles, shapes overlapping photos, thick borders, varied radii.
- **Signature:** sticker packs, marquee text bands, bento-like collage clusters, cursor trails, custom illustrated icons, color-blocked sections that shift palette per scroll.
- **Motion:** bouncy, frequent micro-interactions; hover rotations, color swapping, parallax stickers, marquees; still respect reduced motion and avoid jank.
- **Best for:** creative brands, food/candy, festivals, music, kids brands, personal sites that want to stand out.
- **Avoid:** visual noise without hierarchy; too many fonts (>2 families + display accents); unreadable text over patterns (use solid plates).

### 26 · Bauhaus / Geometric Modernism
- **Vibe:** bold, rational, art-school, form follows function with primary colors and geometry.
- **Palette:** red `#D62828`, blue `#1D4ED8`, yellow `#F4C430`, black `#111111`, cream `#F5EFE3`; flat, no gradients.
- **Type:** geometric sans (Futura-like: Jost, Archivo, Poppins) heavy weights, lowercase/uppercase plays, rotated type blocks.
- **Surfaces:** flat shapes — circles, triangles, bars, quarter-circles; thick black rules; asymmetric grid with diagonal composition.
- **Signature:** geometric compositions intersecting with photos, diagonal layouts, circles as photo masks, oversized numbers, primary color blocks.
- **Motion:** geometric wipes, rotating circles, slide-in bars, staggered block reveals (snappy 300–500ms).
- **Best for:** design studios, art exhibitions, architecture, education, cultural events, poster-like landing pages.
- **Avoid:** primary colors everywhere without neutral breathing room; gimmicky diagonals making text hard to read.

### 27 · Art Deco / Gatsby
- **Vibe:** opulent, symmetrical, theatrical, 1920s glamour.
- **Palette:** deep black/emerald `#0F1F1A`, midnight navy `#0E1730`, champagne gold `#C6A15B`, ivory `#F3EADB`, burgundy `#5A1A26`.
- **Type:** high-contrast display serif (Poiret One, Cinzel, Playfair Display) with wide tracking; geometric sans or serif body; ornament caps.
- **Surfaces:** gold hairline double borders, fan/sunburst/chevron patterns, symmetrical frames, dark luxe gradients, metallic sheen.
- **Signature:** sunburst ornaments, symmetrical frames, gold monogram, arched images, stepped motifs, fan shapes, cocktail-era illustration.
- **Motion:** curtain/fan reveals, shimmer sweeps across gold, slow fade/slide, sparkle accents.
- **Best for:** hotels, bars, theaters, luxury events, jewelry, perfume, awards shows.
- **Avoid:** too much gold on dark (contrast/glare); ornate fonts in body text; non-symmetrical layouts if claiming the style.

### 28 · Blueprint / Technical
- **Vibe:** engineering drawing, precise, transparent, trustworthy; reveals how things are built.
- **Palette:** blueprint blue `#0B3D91` on `#0A2A66` with white lines, OR light paper `#F2F4F1` with cobalt `#1E4FD8` and graphite `#1D2430`.
- **Type:** technical mono (IBM Plex Mono, Space Mono) for labels + sturdy grotesk for headings; uppercase dimension labels.
- **Surfaces:** grid paper background (`repeating-linear-gradient` 1px lines), dashed borders, dimension lines, arrows, numbered callouts, crosshairs.
- **Signature:** annotated diagrams, exploded views (see `explode-effects`), measurement marks, "fig. 1" captions, schematics, coordinate dots.
- **Motion:** draw-in lines (SVG `stroke-dasharray`), sequential callout reveals, measured counters, exploded/assembly scroll.
- **Best for:** engineering/industrial products, hardware, architecture, dev tools, technical docs, portfolios of makers.
- **Avoid:** blueprint blue behind long body text; too many annotations cluttering mobile.

### 29 · Academic / Dark Academia
- **Vibe:** scholarly, archival, moody, literary; old libraries, leather, dust, gold leaf.
- **Palette:** parchment `#EFE6D3`, sepia `#B89B72`, oxblood `#5E1F1F`, forest `#243A2D`, ink `#231F1B`, brass `#9C7C38`; dark mode: `#14110F` + cream.
- **Type:** classical serif (Cormorant, EB Garamond, Libre Baskerville) + serif/sans body, small caps, italics for quotes, footnote numbers.
- **Surfaces:** paper grain, ruled margins, thin double rules, archival photos, wax seals, engraved illustrations.
- **Signature:** footnotes/marginalia, chapter numbers, epigraphs, table of contents UI, library catalog cards, classical statues/engravings.
- **Motion:** page-turn fades, ink-draw lines, slow reveals, typewriter for quotes.
- **Best for:** literature/books, podcasts, courses, journals, boutique hotels, perfumeries, storytelling brands.
- **Avoid:** low-contrast sepia text; using dark academia for fast-moving consumer/SaaS products.

### 30 · Web3 / Futuristic
- **Vibe:** sleek, metallic, iridescent, digital-native, next-gen finance/tech.
- **Palette:** obsidian `#050508` with iridescent gradients (silver→cyan→violet→pink), electric blue `#4D7CFE`, mint, chrome text; or light chrome-on-white for a cleaner variant.
- **Type:** wide/expanded display (Unbounded, Monument-like, Michroma) + clean grotesk; uppercase micro-labels, tabular numerals.
- **Surfaces:** chrome/glass 3D objects, iridescent mesh gradients, fine grid lines, glowing hairlines, rounded dark cards with gradient borders (`border-image`/mask).
- **Signature:** 3D chrome shapes, isometric abstract objects, orbit rings, ticker stats, gradient-border cards, mono wallet-address labels, glowing orbs.
- **Motion:** smooth 3D object rotation, shimmer/iridescent gradient shifts, scroll-linked reveals, number tickers, glowing hover.
- **Best for:** fintech, crypto, AI infrastructure, data platforms, tech conferences.
- **Avoid:** unreadable chrome text on bright background; generic "metaverse" clip-art; neon overuse without hierarchy.

### 31 · Pixel Art / 8-bit
- **Vibe:** retro gaming, playful, nostalgic, lo-fi digital.
- **Palette:** limited 8–16 color palette — e.g. NES-style blue `#3B5DC9`, sky `#41A6F6`, cream `#F5E6C8`, red `#D95763`, green `#5CBF60`, dark `#1A1C2C`.
- **Type:** pixel fonts (Press Start 2P, VT323, Silkscreen) for headings/UI only; readable mono/sans for body.
- **Surfaces:** hard edges (`border-radius: 0`), pixel borders (box-shadow steps), dither patterns, CRT scanlines/vignette optional, sprite icons.
- **Signature:** pixel characters/sprites, dialogue boxes ("PRESS START"), health hearts, inventory grids, pixel cursors, tile maps.
- **Motion:** stepped/framerate animations (`steps()` easing), sprite bobbing, typewriter dialogue, screen shake, 1-up popups.
- **Best for:** indie games, game jams, retro events, playful dev tools, personal sites.
- **Avoid:** pixel fonts for paragraphs; inaccessible tiny text; gimmicks that block navigation.

### 32 · Corporate Memphis (dated)
- **Vibe:** 2019–2022 SaaS illustration style: flat blob people with oversized limbs, abstract shapes, purple/blue gradients.
- **Status:** generally reads as dated or "generic startup". Use only if the brief explicitly asks for it or for parody.
- **If forced:** simplify to clean abstract shapes without the blob people, pair with strong real typography and better color than default purple.
- **Prefer:** a more specific direction (Swiss + real photography, Bento + product visuals, etc.).

---

## Font sourcing notes

- Google Fonts / Fontsource for quick starts (self-host via Fontsource for privacy/perf). Use `font-display: swap` and preload only the hero weight.
- Pairing formula: **distinctive display** (one) + **quiet body** (one) + optional monospace for labels/data. When in doubt, use one family with multiple weights in a theme that allows it (Swiss, Cyberpunk, Terminal).
- Check that the chosen fonts support needed glyphs (currency, accents, CJK) and have a variable-weight option when animating weight.

## Quick texture snippets

```css
/* grain */
.grain::after {
  content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 50; opacity: .06;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
/* blueprint grid */
.blueprint {
  background-color: #0a2a66;
  background-image: linear-gradient(#ffffff14 1px, transparent 1px), linear-gradient(90deg, #ffffff14 1px, transparent 1px);
  background-size: 24px 24px;
}
/* paper */
.paper { background-color: #f6f1e4; background-image: radial-gradient(#0000000a 1px, transparent 1px); background-size: 4px 4px; }
/* scanlines */
.scanlines::before {
  content: ""; position: fixed; inset: 0; pointer-events: none; z-index: 40;
  background: repeating-linear-gradient(to bottom, #0000 0 2px, #0000001f 2px 4px);
  mix-blend-mode: multiply; opacity: .5;
}
```

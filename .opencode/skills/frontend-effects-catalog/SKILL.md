---
name: Frontend Effects Catalog
description: Index of frontend effects, visual styles, animation libraries, component collections and inspiration galleries. Use to find the right technique or library for an effect (explode, exploded view, scroll animation, text reveal, parallax, page transition, custom cursor, marquee, glassmorphism, bento, WebGL, 3D, particles, confetti, preloader), to compare libraries (GSAP, Motion, Lenis, Three.js, R3F, anime.js, Embla, Swup, Barba), or when the user asks what effects or libraries exist and where to find examples.
triggers: [frontend effects, effect catalog, animation library, component collection, inspiration gallery, effect index, library comparison, find effect, effect examples]
license: MIT
metadata:
  tags: [frontend, effects, catalog, libraries, inspiration, resources]
---

# Frontend Effects Catalog

The lookup layer for "what effect is that, how is it built, and what should I use?" Use with `site-themes` (visual styles), `scroll-motion` (scroll), `explode-effects` (explode/particles), `site-interactions` (micro-motion/transitions) and `webgl-3d` (3D). Full annotated links are in [`references/catalog.md`](references/catalog.md).

> Counts and free tiers on gallery sites change; treat numbers as "at time of research" and re-check before quoting them to a user.

## Effect → technique → skill (quick lookup)

| User says… | Usually means | Build with | Skill |
|---|---|---|---|
| "explode effect" / "exploded view" | Product teardown on scroll, or burst | Layered parts + ScrollTrigger pin/scrub; or text/tile burst; GLTF explode | `explode-effects` |
| "animation scroll" / "scroll animations" | Reveal-on-scroll, scrub, pinned scenes | IntersectionObserver/CSS for reveals; GSAP ScrollTrigger for scrub/pin; CSS scroll-driven for simple | `scroll-motion` |
| "smooth scroll" / "Lenis" | Inertial scrolling | Lenis + GSAP ticker + ScrollTrigger.update | `scroll-motion` |
| "scrollytelling" | Text steps + sticky visual, horizontal scroll, image sequence | Sticky split, ScrollTrigger pin + scrub, canvas frames | `scroll-motion` |
| "parallax" | Background layers move slower | ScrollTrigger scrub / CSS `view()` / transform layers | `scroll-motion` |
| "horizontal scroll" | Pinned sideways panels | ScrollTrigger `x` tween + pin; CSS scroll-snap fallback | `scroll-motion` |
| "stacking cards" / "sticky cards" | Cards stack over each other | `position: sticky` + scale/brightness scrub | `scroll-motion` |
| "text animation" / "text reveal" | Line masks, per-char stagger, scramble, typewriter | SplitText (GSAP 3.13+, free) / SplitType / CSS | `site-interactions` |
| "text explode" / "particle text" | Letters scatter / dissolve | DOM spans + GSAP or canvas particles | `explode-effects` |
| "custom cursor" / "cursor effect" | Dot/ring follower, blend mode, labels | `quickTo` + fixed pointer-events none; hide on touch | `site-interactions` |
| "magnetic button" | Element pulls toward cursor | quickTo translate, spring back on leave | `site-interactions` |
| "image trail" | Preview images follow cursor | quickTo float image, crossfade | `site-interactions` |
| "marquee" / "infinite ticker" | Looping strip of text/logos | CSS keyframes duplicated track; GSAP for velocity-linked | `site-interactions` |
| "page transition" | Animated route change | View Transitions API (MPA/SPA), Motion `animateView`, Swup/Barba, overlay wipe | `site-interactions` |
| "shared element" / "image morph" | Thumbnail grows into detail image | View Transitions `view-transition-name` or GSAP Flip | `site-interactions` |
| "preloader" / "loading screen" | Branded intro, counter, curtain | Wait fonts/hero, count up, curtain up; session flag; reduced motion | `site-interactions` |
| "marquee/scroll velocity" | Ticker speeds up with scroll | ScrollTrigger `getVelocity()` + quickTo | `scroll-motion` |
| "confetti" / "burst" | Celebration particles | canvas-confetti (tiny) or custom canvas burst | `explode-effects` |
| "shatter" / "dispersion" | Image breaks into shards/dust | Tile-grid fragment shader or canvas tiles | `explode-effects` |
| "WebGL hero" / "shader background" | Animated gradient/aurora/noise | Single plane + fragment shader (OGL/Three) | `webgl-3d` |
| "3D product" / "GLTF" | Real model viewer, orbiting | Three.js + GLTFLoader + Environment; or R3F + drei | `webgl-3d` |
| "tilt card" / "3D card" | Card tilts with pointer + spotlight | CSS perspective + GSAP quickTo; WebGL only for image distortion | `site-interactions`, `webgl-3d` |
| "image hover distortion" | Ripple/RGB shift/fisheye on hover | OGL/Curtains/Three plane or drei `<Image>` | `webgl-3d` |
| "glassmorphism" / "glass" | Frosted translucent cards | `backdrop-filter` + translucent fills + highlight border | `site-themes` #04 |
| "bento" / "bento grid" | Modular feature tiles | CSS grid with varied spans + gap + visuals | `site-themes` #07 |
| "brutalist" / "neo-brutalism" | Raw borders, hard shadows, clashing color | Thick borders + offset shadows + bold type | `site-themes` #06 |
| "aurora" / "mesh gradient" | Blurry moving colored blobs | CSS blurred gradients or shader fbm | `site-themes` #05, `webgl-3d` |
| "glass + gradient SaaS look" | 2020s startup landing | Often overused — pick a sharper theme if brand allows | `frontend-design` |
| "Swiss" / "editorial" / "minimal" | Grid, type-led, restrained | Type scale, asymmetric grid, rules, one accent | `site-themes` #01/#02 |
| "kinetic typography" | Type is the hero, moving | Marquee lines, split text, masked images in type | `site-themes` #08, `scroll-motion` |
| "liquid / gooey / blob" | Organic morphing shapes | SVG filters (`feGaussianBlur` + `feColorMatrix`), border-radius morph, shaders | `webgl-3d` / CSS |
| "SVG line draw" | Lines draw on scroll | `pathLength="1"` + dasharray/dashoffset or GSAP DrawSVGPlugin (free) | `scroll-motion` |
| "Counter" / "count up" | Numbers tick up on view | IntersectionObserver + rAF, `Intl.NumberFormat` | `site-interactions` |
| "Accordion" / "FAQ" | Expand/collapse rows | `<details>` + grid-rows transition; ARIA if custom | `site-interactions` |
| "Modal" / "drawer" / "menu" | Overlay panels | Native `<dialog>`/popover + focus management | `site-interactions` |
| "noise" / "grain" / "paper texture" | Tactile overlay | Inline SVG feTurbulence data-URI at low opacity | `site-themes` |
| "dark mode / cyberpunk" | Neon on black, HUD details | OKLCH dark neutrals, mono labels, subtle scanlines | `site-themes` #12/#13 |
| "Y2K / vaporwave / retro" | Nostalgic chrome/neon/pixel | Chrome gradients, grid horizon, pixel fonts | `site-themes` #09/#10/#31 |

## Library map (what to reach for)

| Category | Default pick | Alternatives | Notes |
|---|---|---|---|
| **DOM animation engine** | **GSAP** | Motion (`motion`), anime.js v4, Web Animations API, CSS | GSAP free incl. all plugins (standard license; no competing visual builder); Motion MIT, great React integration; WAAPI zero deps |
| **Scroll** | **GSAP ScrollTrigger** + **Lenis** | Motion `useScroll`, CSS `animation-timeline`, Embla/Swiper for carousels, AOS for simple reveals | See `scroll-motion` |
| **React motion** | **Motion** (`motion/react`, formerly Framer Motion) | GSAP `useGSAP`, react-spring, auto-animate | Motion = layout animations, gestures, `animateView()`; GSAP for complex timelines/ScrollTrigger |
| **3D** | **Three.js** or **React Three Fiber** + drei | OGL (tiny WebGL), Babylon.js (games/enterprise), PlayCanvas, Curtains (image planes), PixiJS (2D WebGL), Zdog (pseudo-3D) | R3F ecosystem: drei, @react-three/postprocessing, rapier |
| **Carousels/sliders** | **Embla Carousel** | Swiper, Keen Slider, Splide, Glide | Embla = lightweight, headless, touch; Swiper = batteries included |
| **Smooth scroll** | **Lenis** | native scroll; Locomotive Scroll v5 | Lenis pairs cleanly with GSAP; skip for reduced motion/touch |
| **Page transitions** | **View Transitions API** (browser) | Motion `animateView()`, Swup, Barba.js, GSAP Flip, React Router/Next ViewTransition | Progressive enhancement first |
| **Text splitting** | **SplitText** (free in GSAP 3.13+) | SplitType, Splitting.js, manual spans | Split visually, preserve accessible name |
| **Parallax** | CSS + ScrollTrigger | Rellax, lax.js, Motion `useTransform` | Subtle speed deltas only |
| **SVG** | Inline SVG + CSS / GSAP | DrawSVGPlugin, Vivus, Rough.js, Lottie | Lottie/Rive for designer-made animations |
| **Particles** | Canvas 2D custom / **tsParticles** | three Points, PixiJS particles, canvas-confetti | Cap counts on mobile |
| **Physics/tilt** | vanilla math or GSAP quickTo | matter-js, rapier, @react-three/rapier | Full physics rarely worth it on marketing pages |
| **Charts/data** | Chart.js / D3 / Recharts | Observable Plot, visx, ECharts, ApexCharts | Animate on reveal; provide table fallback |
| **CSS utility** | Tailwind CSS v4 (CSS-first config) | vanilla CSS with custom properties, CSS Modules, Panda, UnoCSS | Tokens in `@theme`; don't ship stock look |
| **Component collections** | shadcn/ui (Radix) | Radix Themes, Base UI, Park UI, DaisyUI, HyperUI, Aceternity UI, Magic UI, React Bits | Great starting points — restyle to the theme |
| **Icons** | **Lucide** | Phosphor, Heroicons, Tabler, Simple Icons (brands), Iconify | Consistent stroke width; don't mix packs |
| **Fonts** | Google Fonts / Fontsource (self-host) | Fontshare, variable fonts, system stack | Preload hero weight; `font-display: swap`; subset |
| **Color tools** | OKLCH palettes / Radix Colors | Coolors, Realtime Colors, Adobe Color, Utopia (fluid type) | Verify contrast; tint neutrals |
| **Images/illustration** | Real photography/product shots | Unsplash, Pexels, unDraw, Storyset, 3dicons, AI-generated with review | Optimize AVIF/WebP; real imagery beats generic blobs |
| **Build** | Vite | Next.js, Astro, SvelteKit, Nuxt | Astro for content sites, Next for React apps/SEO |
| **Animation authoring** | LottieFiles / After Effects → Lottie | Rive (interactive state machines), Theatre.js (3D sequencing), Remotion (video in React) | Adds asset weight; use for illustrations/explainers |

More detail, URLs and what each resource is best for: [`references/catalog.md`](references/catalog.md).

## Inspiration galleries (where to see effects in the wild)

- **Godly** (godly.website) — ultra-high-craft web design, strong on scroll/3D/typography.
- **Awwwards** (awwwards.com) — broad showcase, filter by technology; many heavy WebGL sites.
- **SiteInspire** (siteinspire.com) — clean, design-led sites by style/type.
- **Land-book** (land-book.com) — landing page gallery by industry/style.
- **Lapa Ninja** (lapa.ninja) — landing pages + free resources.
- **One Page Love** (onepagelove.com) — one-page sites.
- **Dribbble / Behance / Pinterest** — visual concepts (not all feasible or accessible; use for direction only).
- **CodePen** (codepen.io) — search "GSAP scroll", "exploded view", "shader" for live code; **React Bits**, **Aceternity UI**, **Magic UI** demos for component-level effects.
- **MotionLab** (motionlab.one) — ScrollTrigger guides/breakdowns; its guidance: 3–5 intentional effects per landing page, not 20.
- **Effect indexes checked while researching this skill:** scrollbox.net (61 scroll effects), gsapvault.com/effects (201 effects, 11 free MIT), animshelf.dev (51 specimens, MIT) — good for browsing names of effects and copying the pattern idea; check license per item before copying code.
- **Official skill repos/docs for AI-assisted work:** `github.com/greensock/gsap-skills` (official GSAP skill pack for agents), motion.dev/docs, threejs.org/docs, `github.com/darkroomengineering/lenis`.

## How to use this catalog in a build

1. Translate the user's effect name into a technique with the table above; if it's a vague "make it cool", pick 3–5 effects aligned with the theme and content — not every effect you know.
2. Open the matching skill (`scroll-motion`, `explode-effects`, `site-interactions`, `webgl-3d`, `site-themes`) for implementation rules and code.
3. Check performance budget and accessibility gates from `frontend-design`; load libraries lazily; respect `prefers-reduced-motion`.
4. Prefer native/CSS (View Transitions, scroll-driven animations, `<dialog>`, `<details>`, scroll-snap, anchor positioning) before adding a library; use libraries for choreography, 3D and cross-browser reliability.
5. If asked to "make it like [site]", identify the underlying *pattern* (e.g. pinned split scrollytelling, editorial type + sticky image stack) and rebuild it for the user's content — don't clone the brand.

## License notes (non-legal summary)

- GSAP + plugins: free under GSAP's standard license, including commercial use; restriction targets building a competing no-code visual animation tool. Check gsap.com/licensing for current terms.
- Motion, Lenis, Three.js, R3F, Embla, Swiper (MIT), Swup, Barba, Lucide, etc. are open source (MIT/ISC/Apache); keep license notices.
- View Transitions API and CSS scroll-driven animations are free web platform features; behavior differs by browser version.
- UI collections (Aceternity, Magic UI, React Bits, HyperUI, Uiverse) mix MIT/free and paid pro components — check each component's license before commercial use.
- Inspiration galleries showcase other people's work: use for analysis and direction, never copy assets/copy/layout wholesale.

# Frontend effects & resources catalog (annotated links)

Organized by job-to-be-done. URLs checked at research time (late 2026); if one moves, search the project name.

## 1. Motion engines & scroll

| Resource | URL | What it's for |
|---|---|---|
| GSAP | https://gsap.com | Industry-standard JS animation platform. Free under the GSAP standard license incl. all plugins (SplitText, ScrollTrigger, Flip, DrawSVG, ScrollSmoother, etc.) since the 2025 Webflow acquisition; license forbids competing no-code visual builders. Docs: https://gsap.com/docs/v3/ |
| ScrollTrigger | https://gsap.com/docs/v3/Plugins/ScrollTrigger/ | Pin, scrub, snap, batch reveals, horizontal scroll, triggers. Most scroll effects are built on this. |
| GSAP official AI skills | https://github.com/greensock/gsap-skills | Agent skills for GSAP core, ScrollTrigger, timelines, React; installable into agent skill folders. |
| Motion (formerly Framer Motion / Motion One) | https://motion.dev | MIT. `motion/react` (layout animations, gestures, `useScroll`, `whileInView`, `animateView()`), vanilla `motion` package. Docs: https://motion.dev/docs |
| Lenis | https://github.com/darkroomengineering/lenis | Lightweight smooth-scroll (lerp or duration); integrates with GSAP ticker + ScrollTrigger. Docs/site: https://lenis.darkroom.engineering (redirects to repo/docs). |
| Locomotive Scroll | https://github.com/locomotivemtl/locomotive-scroll | Smooth scroll + scroll triggers; v5 built on Lenis. |
| anime.js | https://animejs.com | v4 is lightweight, free, supports timelines, scroll observation, springs, SVG, WAAPI. Good GSAP alternative for simpler timelines. |
| AOS | https://michalsnik.github.io/aos/ | Simple animate-on-scroll library (once-only fades); fine for content sites, no scrub/pin. |
| ScrollReveal | https://scrollrevealjs.org | Reveal-on-scroll with sequencing; similar niche as AOS. |
| Rellax | https://github.com/dixonandmoe/rellax | Tiny parallax-only library. |
| lax.js | https://github.com/alexfoxy/lax.js | Lightweight scroll-driven animations via `data-lax` attributes. |
| Swiper | https://swiperjs.com | Full-featured touch slider/carousel; free (MIT) |
| Embla Carousel | https://www.embla-carousel.com | Headless, lightweight, touch-friendly carousel; wonderful for custom scroll-linked galleries. |
| Splide | https://splidejs.com | Accessible, lightweight slider. |
| Keen Slider | https://keen-slider.io | Touch slider with rich hooks. |
| ScrollBox | https://scrollbox.net | Gallery/index of 61 scroll effects (inspiration + names). Re-check count. |
| MotionLab | https://motionlab.one | ScrollTrigger guides/breakdowns; advocates 3–5 effects per landing page. |

## 2. Explode / particle / text / SVG / effects collections

| Resource | URL | What it's for |
|---|---|---|
| GSAP Vault | https://gsapvault.com/effects | 201 GSAP effect demos, 11 free MIT (at research time); `.md` variants of pages for copy-ready notes. Check per-item license. |
| AnimShelf | https://animshelf.dev | 51 animation specimens, MIT (at research time); good for hover/text/loading patterns. |
| React Bits | https://www.reactbits.dev | Open-source animated React components: split text, scrambled text, blurred text, spotlight, tilted cards, particles, etc. |
| Aceternity UI | https://ui.aceternity.com | Motion-heavy React/Tailwind components (background beams, aurora, meteors, 3D cards, text effects). Free + Pro; check per component. |
| Magic UI | https://magicui.design | Animated React components (marquee, bento, shine, particles, number ticker). Free + Pro. |
| 21st.dev | https://21st.dev | Community React/Tailwind component registry (shadcn-compatible), many motion components. |
| Uiverse | https://uiverse.io | Community CSS/Tailwind buttons, loaders, checkboxes, cards. |
| HyperUI | https://www.hyperui.dev | Free Tailwind marketing/app components. |
| CodePen | https://codepen.io | Live experiments for GSAP/ScrollTrigger/Three.js/shader/cursor effects; great for studying implementation details. |
| SplitText (GSAP, free) | https://gsap.com/docs/v3/Plugins/SplitText/ | Split into chars/words/lines with masking; `autoSplit` + `onSplit`. |
| SplitType | https://github.com/lukePeavey/SplitType | Lightweight free alternative for splitting text into elements. |
| Splitting.js | https://splitting.js.org | CSS-variable-based text splitting. |
| canvas-confetti | https://github.com/catdad/canvas-confetti | Tiny confetti burst library; reduced-motion aware options. |
| tsParticles | https://github.com/tsparticles/tsparticles (npm: tsparticles) | Particle backgrounds/confetti/links; modern TypeScript successor to particles.js concepts. |
| PixiJS | https://pixijs.com | Fast 2D WebGL renderer; particles/filters/sprites; also useful for 2D effects. |
| Vivus | https://github.com/maxwellito/vivus | SVG line drawing. |
| Rough.js | https://roughjs.com | Hand-drawn/sketchy shapes for zine/brutalist looks. |
| matter-js | https://brm.io/matter-js/ | 2D physics engine (playful interactions, not typical marketing pages). |
| Spline | https://spline.design | Browser 3D design + embeddable web scenes; quick 3D heroes without hand-writing Three.js. |

## 3. 3D / WebGL / shaders

| Resource | URL | What it's for |
|---|---|---|
| Three.js | https://threejs.org | De-facto WebGL library: GLTF, PBR, postprocessing, examples. Docs: https://threejs.org/docs/ |
| React Three Fiber | https://docs.pmnd.rs/react-three-fiber | React renderer for Three.js. |
| drei | https://github.com/pmndrs/drei | R3F helpers: Environment, ContactShadows, Float, ScrollControls, MeshTransmissionMaterial, Image, Html, etc. |
| @react-three/postprocessing | https://github.com/pmndrs/react-postprocessing | Bloom, noise, vignette, depth-of-field effects for R3F. |
| OGL | https://github.com/oframe/ogl | Minimal (~25KB) WebGL library by oframe; great for shader planes and image distortion. |
| Curtains.js | https://www.curtainsjs.com | WebGL planes synced to DOM images/videos; hover distortion, slideshows. |
| PixiJS | https://pixijs.com | 2D WebGL/WebGPU; filters, particles, sprites. |
| Babylon.js | https://www.babylonjs.com | Full 3D engine (games, enterprise, XR). |
| PlayCanvas | https://playcanvas.com | Browser editor + engine, collaborative 3D. |
| Zdog | https://zzz.dog | Pseudo-3D flat vector engine (cute round shapes, no WebGL). |
| Theatre.js | https://www.theatrejs.com | Motion design sequencer for Three.js / DOM; keyframe editing UI. |
| Shadertoy | https://www.shadertoy.com | Shader examples/inspiration; adapt GLSL with attribution. |
| The Book of Shaders | https://thebookofshaders.com | Learn fragment shaders from scratch. |
| Poly Haven | https://polyhaven.com | CC0 HDRIs, models, textures. |
| glTF Sample Models | https://github.com/KhronosGroup/glTF-Sample-Assets | Free GLTF models for testing. |
| gltf-transform | https://gltf-transform.dev | CLI to optimize/compress GLB (Draco, Meshopt, KTX2/WebP). |
| model-viewer | https://modelviewer.dev | Google's web component for `<model-viewer>` AR/3D product embeds; easy fallback for simple product spins. |

## 4. Page transitions & routing

| Resource | URL | What it's for |
|---|---|---|
| View Transitions API (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API | Cross-document (`@view-transition`) + same-document (`startViewTransition`), shared elements via `view-transition-name`. |
| chrome.dev View Transitions | https://developer.chrome.com/docs/web-platform/view-transitions | Patterns, customization, pseudo-element tree. |
| Motion `animateView()` | https://motion.dev/docs/react-animate-view (check current path) | Spring-based control over View Transitions in React. |
| Swup | https://swup.js.org | MPA page transition library with plugins (scripts, preload, scroll, accessibility). |
| Barba.js | https://barba.js.org | MPA transitions with GSAP-friendly hooks and namespaces. |
| GSAP Flip | https://gsap.com/docs/v3/Plugins/Flip/ | Layout/shared-element morph animations (list → detail, filters, grids). |
| Next.js View Transitions | https://nextjs.org/docs (search "viewTransition") | Experimental `<ViewTransition>` integration in App Router; check version. |

## 5. UI foundations & component sources

| Resource | URL | What it's for |
|---|---|---|
| shadcn/ui | https://ui.shadcn.com | Copy-in React/Tailwind components on Radix; theme via CSS variables. Restyle tokens so it doesn't look stock. |
| Radix Primitives / Themes | https://www.radix-ui.com | Accessible unstyled primitives + polished theme. |
| Base UI | https://base-ui.com | Unstyled accessible components from ex-Radix/MUI folks. |
| Tailwind CSS | https://tailwindcss.com | Utility CSS, v4 CSS-first config with `@theme` tokens. |
| DaisyUI | https://daisyui.com | Tailwind component classes/themes. |
| Park UI | https://park-ui.com | Components styling Ark UI + Panda CSS. |
| Headless UI | https://headlessui.com | Tailwind Labs unstyled components. |
| MDN Web Docs | https://developer.mozilla.org | `<dialog>`, `popover`, `details`, View Transitions, `@starting-style`, scroll-driven animations. |

## 6. Design inspiration & galleries

| Resource | URL | What it's for |
|---|---|---|
| Godly | https://godly.website | Curated high-craft web design (3D, typography, motion). |
| Awwwards | https://www.awwwards.com | Broad awards showcase; filter by technology. |
| SiteInspire | https://www.siteinspire.com | Design-led sites filtered by style/type. |
| Land-book | https://land-book.com | Landing page gallery by style/industry. |
| Lapa Ninja | https://www.lapa.ninja | Landing pages + free design resources. |
| One Page Love | https://onepagelove.com | One-page website gallery. |
| Dribbble | https://dribbble.com | Visual concepts/shots. |
| Behance | https://www.behance.net | Case studies/portfolios. |
| Mobbin | https://mobbin.com | Mobile/web app UI patterns (flows, screens). |
| Refero | https://refero.design | Real product/web page design references. |
| Httpster / Minimal Gallery | https://httpster.net , https://minimal.gallery | Clean/minimal web inspiration. |
| Dark Mode Design | https://www.darkmodedesign.com | Dark UI inspiration. |
| SaaS Landing Page | https://saaslandingpage.com | SaaS landing examples. |
| Landings.dev | https://landings.dev | Landing page gallery. |

## 7. Type, color, icons, imagery

| Resource | URL | What it's for |
|---|---|---|
| Google Fonts | https://fonts.google.com | Free font families + pairing ideas. |
| Fontshare | https://www.fontshare.com | Free quality typefaces (Satoshi, General Sans, Clash Display, Cabinet Grotesk, etc.). |
| Fontsource | https://fontsource.org | Self-hosted web font packages (npm) for privacy/perf. |
| Utopia | https://utopia.fyi | Fluid type & space scales (clamp generators), design token export. |
| Type Scale | https://typescale.com | Quick type scale previews. |
| Realtime Colors | https://realtimecolors.com | Preview palettes/fonts on a real landing layout. |
| Coolors | https://coolors.co | Palette generator. |
| Radix Colors | https://www.radix-ui.com/colors | Accessible scales (light/dark, alpha variants). |
| OKLCH Color Picker | https://oklch.com | Build/tune OKLCH palettes with contrast info. |
| Contrast checker (WebAIM) | https://webaim.org/resources/contrastchecker/ | Verify WCAG contrast ratios. |
| Lucide | https://lucide.dev | Consistent open-source icon set (MIT). |
| Phosphor Icons | https://phosphoricons.com | Flexible icon family (6 weights). |
| Heroicons | https://heroicons.com | Tailwind Labs icons (outline/solid). |
| Tabler Icons | https://tabler.io/icons | 5000+ stroke icons. |
| Simple Icons | https://simpleicons.org | Brand logos as SVG. |
| Iconify | https://iconify.design | Unified search across icon sets. |
| Unsplash | https://unsplash.com | Free photography (check license, self-host/optimize). |
| Pexels | https://www.pexels.com | Free photos/videos. |
| unDraw | https://undraw.co | Recolorable SVG illustrations. |
| Storyset | https://storyset.com | Customizable illustrations. |
| 3dicons | https://3dicons.co | Free open-source 3D icons (CC0). |
| LottieFiles | https://lottiefiles.com | Lottie animations + player; check each asset license. |
| Rive | https://rive.app | Interactive state-machine animations; runtime for web/React. |
| Remotion | https://www.remotion.dev | Make videos with React (programmatic motion graphics). |

## 8. Effect naming glossary (what to call things)

Use these names when searching galleries/tutorials or asking a tool:

- **Scroll**: reveal, fade-in-up, clip reveal, mask reveal, image zoom-out, parallax, scrub, pin, sticky split, horizontal scroll, stacked cards, image sequence, scroll velocity skew, reading progress, theme shift, sticky header hide/show, sticky hero shrink, chapter nav.
- **Explode**: exploded view, exploded diagram, disassembly scroll, parts breakdown, ghost silhouette, callout lines, reassembly, text burst, letter scatter, particle text, image tiles, pixel shatter, Voronoi shatter, dispersion, RGB split, GLTF parts explode, blast/confetti.
- **Text**: split text, line mask, word rotate, scramble/decode, typewriter, variable font weight hover, text on path, marquee text, kinetic type, text mask image/video, highlight marker, drop cap, counters/odometer.
- **Cursor/hover**: custom cursor, difference-blend cursor, magnetic button, image trail, hover preview, hover reveal, distortion hover, RGB shift, tilt card, spotlight glow, shine/sweep, shine border, label swap, arrow nudge, ripple, gooey hover, accordion FAQ.
- **Loading/transition**: preloader counter, curtain reveal, shutter, page wipe, shared-element transition, crossfade, flip, overlay loader, skeleton shimmer, progress bar, spinner, morphing blob loader, text cycle loader.
- **WebGL/3D**: shader hero, mesh gradient, aurora, liquid metal/chrome, fresnel, holographic/iridescent, particle field, floating product, orbit controls, 3D text, displaced image, fisheye, refraction/glass, bloom, depth of field, noise grain, postprocessing.
- **Style**: glassmorphism, neo-brutalism, bento grid, aurora, kinetic typography, Y2K, Frutiger Aero, claymorphism, soft UI, neumorphism, Swiss/International, editorial, luxury, retro-futurism, space age, cyberpunk, tech noir, terminal/hacker, monochrome, vaporwave, synthwave, Memphis, risograph, zine/collage, organic/biophilic, Japanese minimal/ma, Scandinavian, maximalism, Bauhaus, Art Deco, blueprint, dark academia, web3/chrome, pixel art.

## 9. Quick selection heuristics

- **Marketing site / landing page:** 1 hero moment (shader/text/3D) + 1 scroll sequence (pin/scrub/explode) + reveals + hover micro-interactions + footer CTA. Stop there.
- **Portfolio:** editorial/kinetic typography + hover image previews + case-study hero transitions + 1 signature scroll piece per case study.
- **Product/SaaS:** bento or Swiss structure + subtle aurora/glass accents + product UI screenshots with motion (tabs, live demo) + reveal-on-scroll + pricing toggle.
- **Docs/blog:** readability first; sticky TOC, progress bar, code copy buttons, simple fades. Avoid heavy WebGL and scroll-jacking.
- **Event/culture:** expressive theme (risograph, maximalism, vaporwave, kinetic) + marquee + preloader (once) + gallery + bold hover states; still respect reduced motion.
- **E-commerce/product:** 3D or exploded-view viewer + clean gallery + sticky add-to-cart + fast images; test mobile FPS before committing to 3D.

# Launch checklist (a11y · performance · SEO · QA)

Run through this before calling a frontend done.

## 1. Semantics & accessibility

- [ ] One `<h1>`; heading levels descend without skips. Landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`, `<section aria-labelledby>`.
- [ ] Every interactive element is a real `<button>`/`<a>` (not a clickable `<div>`). Buttons have `type="button"` unless submitting.
- [ ] Visible `:focus-visible` outline on every focusable element; focus order matches visual order; skip-to-content link if there is a long nav.
- [ ] Images: meaningful `alt`; decorative images `alt=""`; inline SVGs either `aria-hidden="true"` or given `<title>`/`role="img"`.
- [ ] Icon-only buttons have `aria-label`. Toggles use `aria-pressed`/`aria-expanded`; dialogs use `<dialog>` or `role="dialog"` + `aria-modal` + focus trap + Escape close.
- [ ] Forms: `<label for>`, `autocomplete`, `inputmode`, inline error text linked via `aria-describedby`, `aria-invalid` on error. Never rely on placeholder alone.
- [ ] Color is never the only signal (errors, links, chart series). Text contrast ≥ 4.5:1; large text (≥24px or ≥18.66px bold) ≥ 3:1; UI controls ≥ 3:1.
- [ ] Video has captions; autoplaying media is muted and has a pause control. No content flashes more than 3 times per second.
- [ ] `prefers-reduced-motion: reduce` disables parallax, scrub, marquees, auto-playing loops, and long transitions; content still appears at its final state. Verify by emulating the media query.
- [ ] Marquees/scrolling tickers pause on hover/focus and have a reduced-motion fallback (static wrap or horizontal scroll).
- [ ] Custom cursor never removes the native cursor unless a visible custom indicator tracks it; cursor effects are skipped on touch and reduced motion.
- [ ] Content is in the DOM and readable when JS fails or slow (don't ship `opacity: 0` in CSS for content that depends on JS to appear). If using scroll reveals, add a `<noscript>` fallback or apply hidden state from JS.
- [ ] `lang` attribute on `<html>`. Page has a meaningful `<title>`.

## 2. Performance

- [ ] Images: AVIF/WebP with fallback, `srcset`/`sizes`, explicit `width`/`height` or `aspect-ratio`, hero gets `fetchpriority="high"` and no lazy loading; below-fold gets `loading="lazy" decoding="async"`.
- [ ] Fonts: `@font-face` with `font-display: swap` (or `optional` for body), `preload` only the 1–2 most critical files, subset, preconnect to the font CDN, `size-adjust` fallback metric overrides to avoid CLS.
- [ ] JS: check bundle size; dynamic `import()` for 3D/animation libraries, load them on intersection or after first paint; no moment.js/lodash full builds; tree-shake Three.js imports.
- [ ] Animations use `transform`/`opacity`; no animating `width`, `height`, `top`, `left`, `box-shadow`, `filter: blur` on large surfaces (except sparingly).
- [ ] `will-change: transform` only on elements currently animating; avoid it on dozens of nodes.
- [ ] `requestAnimationFrame` loops pause when the canvas/tab is offscreen or hidden (`IntersectionObserver`, `visibilitychange`). Canvas DPR capped (`Math.min(devicePixelRatio, 2)`).
- [ ] Long page: `content-visibility: auto` + `contain-intrinsic-size` on below-fold sections.
- [ ] Third-party scripts (analytics, chat) deferred; no render-blocking scripts in `<head>` without `defer`/`async`/`type="module"`.
- [ ] Test on a throttled "Fast 3G / 4× CPU slowdown" profile; LCP < 2.5s, CLS < 0.1, INP < 200ms.
- [ ] Smooth-scroll (Lenis) and scroll listeners don't cause long tasks; ScrollTrigger uses its own optimized listeners.

## 3. Responsive & cross-device

- [ ] Test widths: 360, 390, 768, 1024, 1280, 1440, 1920. No horizontal scroll (check `document.documentElement.scrollWidth <= innerWidth`).
- [ ] Touch targets ≥ 44×44px with spacing; hover-only interactions have tap/click equivalents (`@media (hover: hover) and (pointer: fine)` guards hover effects).
- [ ] Fluid type with `clamp()`; no text smaller than 14px for body; line lengths capped with `max-inline-size`.
- [ ] Sticky/pinned sections behave on mobile Safari/Chrome (use `100svh`/`100dvh` instead of `100vh` where full-height matters).
- [ ] `overflow-x: clip` instead of `hidden` where sticky positioning must keep working.
- [ ] Motion intensity reduced on small screens (shorter distances, fewer pins, lighter/no WebGL canvas).

## 4. SEO & sharing

- [ ] `<title>` (50–60 chars) and `<meta name="description">` (140–160 chars) written for the page.
- [ ] Open Graph + Twitter card tags with a 1200×630 image; `<link rel="canonical">`.
- [ ] Favicon + apple-touch-icon + `theme-color`.
- [ ] Structured data (`Organization`, `Product`, `Article`, `FAQPage`) where relevant, valid JSON-LD.
- [ ] Semantic HTML content is present in the initial HTML (SSR/SSG) for crawlers; links are real `<a href>`.
- [ ] `robots.txt` / `sitemap.xml` for multi-page sites.

## 5. QA & polish

- [ ] No console errors/warnings; no 404s for fonts/images/scripts.
- [ ] Links have hover/focus states; external links have `rel="noopener"` when `target="_blank"`.
- [ ] 404 / empty / loading / error states designed.
- [ ] Copy: no lorem ipsum, no placeholder names like "John Doe" or "Acme" unless intentional, consistent capitalization and punctuation.
- [ ] Favicon and title correct; social preview image looks right (test with a card validator or locally).
- [ ] Screenshot desktop + mobile; compare against the chosen theme's reference points (typography, spacing, color restraint).
- [ ] Respect user settings: reduced motion, dark/light scheme (`color-scheme`), forced-colors high-contrast mode not broken (test with `forced-colors: active` if possible).

# Design tokens starter

Copy into `styles/tokens.css` and tune per theme. OKLCH keeps lightness perceptually even, so dark/light and accent swaps stay balanced. Provide sRGB fallbacks only when you must support very old browsers.

```css
:root {
  color-scheme: light dark;

  /* ---- Color (light default, tinted neutrals) ---- */
  --bg:            oklch(0.975 0.008 95);
  --bg-elevated:   oklch(0.99 0.005 95);
  --surface:       oklch(0.95 0.01 95);
  --surface-2:     oklch(0.915 0.014 95);
  --text:          oklch(0.22 0.02 80);
  --text-muted:    oklch(0.48 0.02 80);
  --border:        oklch(0.86 0.014 90);
  --border-strong: oklch(0.7 0.02 85);
  --accent:        oklch(0.62 0.19 35);   /* vermilion */
  --accent-hover:  oklch(0.56 0.2 35);
  --accent-2:      oklch(0.55 0.12 240);  /* secondary, use sparingly */
  --on-accent:     oklch(0.985 0.005 95);
  --success:       oklch(0.6 0.14 150);
  --warning:       oklch(0.75 0.15 80);
  --danger:        oklch(0.58 0.2 25);
  --ring:          oklch(0.62 0.19 35 / 0.55);

  /* ---- Typography ---- */
  --font-display: "Fraunces", "Iowan Old Style", Georgia, serif;
  --font-body:    "Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono:    "JetBrains Mono", ui-monospace, "Cascadia Code", monospace;

  --text-xs:   0.75rem;
  --text-sm:   0.875rem;
  --text-base: clamp(1rem, 0.96rem + 0.2vw, 1.125rem);
  --text-lg:   clamp(1.15rem, 1.08rem + 0.35vw, 1.35rem);
  --text-xl:   clamp(1.4rem, 1.25rem + 0.75vw, 1.85rem);
  --text-2xl:  clamp(1.8rem, 1.5rem + 1.5vw, 2.75rem);
  --text-3xl:  clamp(2.4rem, 1.8rem + 3vw, 4.25rem);
  --text-hero: clamp(3rem, 1.9rem + 5.6vw, 7.5rem);

  --leading-tight: 1.05;
  --leading-snug:  1.25;
  --leading-body:  1.6;
  --tracking-tight: -0.03em;
  --tracking-wide:  0.08em;

  /* ---- Space (8px rhythm) ---- */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.5rem;
  --space-6: 2rem;
  --space-7: 3rem;
  --space-8: 4rem;
  --space-9: 6rem;
  --section-y: clamp(4rem, 9vw, 10rem);
  --gutter: clamp(1.25rem, 4vw, 3rem);
  --container: 1280px;
  --measure: 68ch;

  /* ---- Shape & depth ---- */
  --radius-sm: 6px;
  --radius-md: 14px;
  --radius-lg: 24px;
  --radius-full: 999px;
  --shadow-sm: 0 1px 2px oklch(0.2 0.02 80 / 0.08), 0 2px 8px oklch(0.2 0.02 80 / 0.06);
  --shadow-lg: 0 12px 32px oklch(0.2 0.02 80 / 0.14), 0 2px 6px oklch(0.2 0.02 80 / 0.08);
  --border-w: 1px;

  /* ---- Motion ---- */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --dur-fast: 150ms;
  --dur-med: 300ms;
  --dur-slow: 600ms;
  --dur-scene: 1200ms;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg:            oklch(0.16 0.015 80);
    --bg-elevated:   oklch(0.2 0.02 80);
    --surface:       oklch(0.23 0.022 80);
    --surface-2:     oklch(0.28 0.025 80);
    --text:          oklch(0.94 0.01 95);
    --text-muted:    oklch(0.72 0.015 95);
    --border:        oklch(0.34 0.02 80);
    --border-strong: oklch(0.48 0.025 80);
    --accent:        oklch(0.72 0.17 38);
    --accent-hover:  oklch(0.78 0.16 38);
    --on-accent:     oklch(0.16 0.015 80);
    --shadow-sm: 0 1px 2px oklch(0 0 0 / 0.4);
    --shadow-lg: 0 16px 40px oklch(0 0 0 / 0.55);
  }
}

@media (prefers-reduced-motion: reduce) {
  :root { --dur-fast: 0.01ms; --dur-med: 0.01ms; --dur-slow: 0.01ms; --dur-scene: 0.01ms; }
}
```

## Rules of thumb

- **60-30-10:** neutral background/surfaces dominate, text/typography structure the page, accent earns attention. Accent appears on the primary CTA, active states, maybe one decorative element.
- **Contrast check:** compute with a tool or `oklch` lightness deltas as a rough guide: body text ≈ 0.45+ lightness away from its background. Always verify (e.g., Chrome DevTools contrast, `polished`, or a quick script). Muted text must still pass 4.5:1.
- **Type scale:** 1.2 (minor third) for dense UI, 1.25–1.333 for marketing pages. Display sizes get tighter tracking (`-0.02em` to `-0.04em`), smaller text gets neutral or slightly positive tracking.
- **Spacing:** use the scale; whitespace is the main "premium" signal. Let sections breathe (`--section-y`).
- **Radii language:** pick a family — sharp (0–4px, Swiss/brutalist), medium (8–16px, product), soft (20–32px, friendly), or mixed intentionally by nesting (outer > inner).
- **Borders vs shadows:** choose one primary depth language per theme. Glass = translucent fill + inner highlight + blur; brutalist = hard border + offset solid shadow; luxury = hairlines + subtle shadow.
- **Dark mode:** don't just invert. Darken surfaces with slight hue tint, desaturate large accent areas, raise shadows, dim images slightly (`filter: brightness(0.9)`), keep accent lightness higher for contrast.
- **Motion tokens:** most UI transitions 150–300ms with `--ease-out`; entrances 500–800ms; scroll scenes can be longer since the user controls time.

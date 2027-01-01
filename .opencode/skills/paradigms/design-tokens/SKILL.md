---
name: design-tokens
description: "Design-token architecture — the 3-tier model (primitive → semantic → component), naming (--color-surface-raised, never --gray-200), CSS custom properties with fallback chains, light/dark via [data-theme], scale ramps for spacing/radii/shadows/durations, and the no-raw-hex-in-components rule. Use when establishing or auditing any design system, theming setup, or CSS variable layer."
triggers: [design tokens, css variables, custom properties, token system, semantic tokens, theme tokens, design system tokens, theming setup]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css, tokens]
---

# design-tokens

> One-line truth: a token is a *decision* given a name — if your component says `#3b82f6`, the decision was never made, it was defaulted.

## When to use it
- Starting any design system, component library, or themed site
- Auditing CSS for raw hex/px drift before a rebrand or dark mode
- Multi-brand or white-label products where one stylesheet serves N themes
- Onboarding: tokens are the contract between design and code

## When NOT to (and what to use instead)
- One-off landing page with no theme/dark mode → plain CSS is fine; don't build a token pipeline for 400 lines
- Runtime theming with user-generated palettes (e.g. avatar colors) → inline styles + JS, not token files
- You only need dark mode, not a system → see `color-dark-mode` for the minimal path

## The exact recipe (ordered)
1. **Tier 1 — Primitives.** Raw, mute values: full color ramps, spacing scale, radii, shadows, durations, easings. Primitives are context-free and NEVER referenced by components.
2. **Tier 2 — Semantic.** Purpose-bound aliases: `--color-surface-raised`, `--color-text-muted`, `--color-action`. This is the tier components consume. Names answer "why", never "what".
3. **Tier 3 — Component.** Optional, component-scoped bindings: `--button-bg: var(--color-action)`. Use only when a component genuinely needs its own knob.
4. **Name by role, not value**: `--color-surface-raised` not `--gray-200`; `--space-4` ok only because the scale IS the role. When in doubt, ask "what decision is this?"
5. **Fallback chains**: semantic tokens reference primitives inside `var()` defaults — `--color-action: var(--blue-500, #2563eb)`. Missing primitive = sane fallback, not a broken build.
6. **Theme via attribute**: `[data-theme="dark"]` re-binds *semantic* tokens to different primitives. Components never change. Respect `prefers-color-scheme` as the default when no attribute is set.
7. **No raw hex/px in components.** Grep CI rule: any hex outside `tokens.css` fails the build.
8. **Ship a token file skeleton** (below) before any component. Components come second, always.

## Tokens skeleton (copy-paste)
```css
/* ===== tokens.css — Tier 1: primitives ===== */
:root {
  /* color ramp (9-stop neutral + 4-stop brand) */
  --gray-50: #f8fafc;  --gray-100: #f1f5f9; --gray-200: #e2e8f0;
  --gray-300: #cbd5e1; --gray-400: #94a3b8; --gray-500: #64748b;
  --gray-700: #334155; --gray-800: #1e293b; --gray-900: #0f172a;
  --blue-300: #93c5fd; --blue-500: #3b82f6; --blue-600: #2563eb; --blue-700: #1d4ed8;
  --green-600: #16a34a; --red-600: #dc2626; --amber-500: #f59e0b;

  /* spacing — 4/8px base */
  --space-1: 0.25rem;  /* 4px  */  --space-2: 0.5rem;   /* 8px  */
  --space-3: 0.75rem;  /* 12px */  --space-4: 1rem;     /* 16px */
  --space-6: 1.5rem;   /* 24px */  --space-8: 2rem;     /* 32px */
  --space-12: 3rem;    /* 48px */  --space-16: 4rem;    /* 64px */

  /* radii */
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 16px; --radius-xl: 24px; --radius-full: 999px;

  /* shadow scale (ambient + key) */
  --shadow-sm: 0 1px 2px rgba(15,23,42,.08), 0 1px 3px rgba(15,23,42,.06);
  --shadow-md: 0 2px 4px rgba(15,23,42,.10), 0 6px 12px rgba(15,23,42,.10);
  --shadow-lg: 0 6px 12px rgba(15,23,42,.12), 0 16px 32px rgba(15,23,42,.16);

  /* motion */
  --duration-fast: 140ms; --duration-base: 220ms; --duration-slow: 360ms;
  --ease-standard: cubic-bezier(.2, .8, .2, 1);
  --ease-decelerate: cubic-bezier(0, 0, .2, 1);
}

/* ===== Tier 2: semantic (components consume THESE) ===== */
:root {
  --color-surface: var(--gray-50, #f8fafc);
  --color-surface-raised: var(--gray-50, #ffffff);   /* cards, popovers */
  --color-surface-sunken: var(--gray-100, #f1f5f9);  /* wells, code blocks */
  --color-text: var(--gray-900, #0f172a);
  --color-text-muted: var(--gray-500, #64748b);      /* still ≥ 4.5:1 on surface */
  --color-action: var(--blue-600, #2563eb);
  --color-action-hover: var(--blue-700, #1d4ed8);
  --color-action-contrast: #ffffff;
  --color-success: var(--green-600, #16a34a);
  --color-danger: var(--red-600, #dc2626);
  --color-focus-ring: var(--blue-500, #3b82f6);
  --border-hairline: 1px solid var(--gray-200, #e2e8f0);
}

/* ===== Dark theme: rebind SEMANTIC tier only ===== */
[data-theme="dark"] {
  --color-surface: var(--gray-900, #0f172a);
  --color-surface-raised: var(--gray-800, #1e293b);  /* elevation = lighter on dark */
  --color-surface-sunken: #0b1120;
  --color-text: var(--gray-100, #f1f5f9);
  --color-text-muted: var(--gray-400, #94a3b8);
  --color-action: var(--blue-300, #93c5fd);
  --color-action-hover: #bfdbfe;
  --color-action-contrast: var(--gray-900, #0f172a);
  --border-hairline: 1px solid var(--gray-700, #334155);
  --shadow-sm: 0 1px 2px rgba(0,0,0,.4);              /* shadows weaken on dark */
  --shadow-md: 0 4px 10px rgba(0,0,0,.5);
  --shadow-lg: 0 12px 28px rgba(0,0,0,.6);
}
@media (prefers-color-scheme: dark) {   /* no attribute set → follow OS */
  :root:not([data-theme="light"]) { /* same rebinds as [data-theme="dark"] */ }
}

/* ===== Tier 3: component (only when needed) ===== */
:root { --button-radius: var(--radius-md); --card-radius: var(--radius-lg); }
```

## Component usage pattern
```css
.card { background: var(--color-surface-raised); border: var(--border-hairline);
  border-radius: var(--card-radius, var(--radius-lg)); box-shadow: var(--shadow-md);
  padding: var(--space-6); color: var(--color-text); }
.button-primary { background: var(--color-action); color: var(--color-action-contrast);
  border-radius: var(--button-radius, var(--radius-md)); padding: var(--space-3) var(--space-6);
  transition: background var(--duration-fast, 140ms) var(--ease-standard); }
.button-primary:hover { background: var(--color-action-hover); }
.button-primary:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: 2px; }
```
Zero raw hex. Zero unexplained px. The component reads like intent.

## Compressed reference
| knob | safe range | note |
|---|---|---|
| spacing base | 4px (0.25rem) | 8px for loose layouts; never mix bases |
| neutral ramp | 9 stops | tint/shade programmatically, don't hand-pick |
| radii ramp | sm 6 / md 10 / lg 16 / xl 24 | full only for pills |
| shadow tiers | 3 (sm/md/lg) | more tiers = decision fatigue |
| durations | 140 / 220 / 360ms | fast=hover, base=state, slow=layout |
| semantic name | `--color-<role>` | never `--blue-*`, never `--color-1` |
| theme attr | `[data-theme]` on `<html>` | one attribute, whole page rebinds |
| fallback | always `var(--tok, <primitive-or-literal>)` | tokens must degrade, not crash |

## Common mistakes (✕ hard rules)
- ✕ Raw hex/px anywhere in a component file — add a token or alias instead
- ✕ Semantic names describing appearance (`--color-gray-button`) — role, not looks
- ✕ Components referencing Tier-1 primitives directly — they go through Tier 2
- ✕ Dark mode as a second stylesheet of overrides — rebind semantics on `[data-theme]`, done
- ✕ `--gray-200` consumed by a component and later "rebranded" in 40 places — that's what tiers prevent
- ✕ Token fallbacks that are pure magic numbers with no primitive behind them
- ✕ Tokens with no owner/source of truth (Figma ≠ code) — pick one generator or one manual file, both drift otherwise
- ✕ Renaming primitives casually — primitives are the stable anchor; rename semantics freely, primitives almost never

## Definition of done
- [ ] Three tiers present (primitives, semantic, component-optional) in one `tokens.css`
- [ ] `[data-theme="dark"]` rebinds semantics only; no component file mentions a theme
- [ ] `prefers-color-scheme` respected when no `data-theme` attribute is set
- [ ] Zero hex/px literals in component CSS (grep-verified in CI)
- [ ] Every `var()` carries a fallback or references a defined token
- [ ] Text/muted pairs ≥ 4.5:1 in BOTH themes (muted is the usual failure)
- [ ] Spacing on one base, radii on 4 ramp steps, one shadow scale, 3 durations

## Related paradigms
- `color-dark-mode` — OKLCH ramps and elevation-by-lightness for the dark theme
- `elevation-depth` — the shadow half of the token story
- `spacing-density` — spacing ramps with compact/comfortable density modes
- `motion-tokens` — duration/easing ramps as first-class tokens
- `type-scale` — the type-size half of the same skeleton

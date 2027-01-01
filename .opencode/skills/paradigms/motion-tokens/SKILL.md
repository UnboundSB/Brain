---
name: motion-tokens
description: "Motion as a token system — duration ramp (instant 90 / fast 140 / base 200 / slow 300 / slower 480ms), named easing curves, directional and brief transitions, transforms+opacity only, prefers-reduced-motion kill switch, stagger formula i*24ms. Use when adding any UI transition or micro-animation."
triggers: [motion tokens, animation tokens, easing curves, duration ramp, cubic-bezier, reduced motion, stagger animation, transition tokens, micro-interactions]
license: MIT
metadata:
  tags: [paradigm, styling, frontend, css]
---

# motion-tokens

> One-line truth: motion is information about *what changed and where it came from* — if an animation can't say that, delete it.

## When to use it
- Any state change the user should notice: hover, press, open/close, add/remove, route change
- Design systems standardizing transitions across components and teams
- Lists/grids where entrance should cascade instead of popping in uniformly

## When NOT to (and what to use instead)
- Scroll-linked choreography / pinned scenes → `scroll-motion` (GSAP ScrollTrigger territory)
- Deliberate decorative spectacle (confetti, loops) → not tokens; bespoke, opt-in only
- Page-load hero reveals → `scroll-motion` or a one-shot keyframe, still consuming these duration/easing tokens
- Anything looping forever in content areas → nothing; infinite motion is distraction, not design

## The exact recipe (ordered)
1. **Tokens first.** Define the five durations and four easings below. Every transition references tokens — zero raw `ms` or hand-typed cubic-beziers in components.
2. **Motion is directional.** Entering elements move *toward* their resting place along the axis of the change (panel from the edge it docks to; toast from below). Exiting reverses. Never fade-in-place what could slide from somewhere.
3. **Brief.** UI feedback ≤ 200ms; spatial changes ≤ 300ms; nothing over 480ms except deliberate page transitions.
4. **Transforms + opacity only.** `opacity`, `transform` (translate/scale/rotate). Never animate width/height/top/left/margin — layout thrash and jank.
5. **Easing by intent.** Entering → decelerate (fast start, soft landing). Exiting → accelerate. State change both ways → standard. Emphasized only for hero moments.
6. **Stagger, don't synchronize.** List children delay `i * 24ms` (20–30ms range). Cap total cascade at ~300ms; beyond that it reads as lag, not craft.
7. **Kill switch.** Every animation ships inside `@media (prefers-reduced-motion: no-preference)` or is zeroed in the `reduce` branch. No exceptions, including spinners (swap to opacity pulse).

## Tokens (copy-paste)
```css
:root {
  --dur-instant: 90ms;    /* micro feedback: press, toggle */
  --dur-fast: 140ms;      /* hover, focus ring, icon nudge */
  --dur-base: 200ms;      /* default UI: dropdown, tab, tooltip */
  --dur-slow: 300ms;      /* spatial: drawer, accordion, modal in */
  --dur-slower: 480ms;    /* page-level transitions only */
  --ease-standard: cubic-bezier(.2, 0, 0, 1);      /* both ways, most UI */
  --ease-emphasized: cubic-bezier(.2, 0, 0, 1.2);  /* hero / overshoot, use sparingly */
  --ease-decelerate: cubic-bezier(0, 0, 0, 1);     /* entering */
  --ease-accelerate: cubic-bezier(.3, 0, 1, 1);    /* exiting */
  --stagger: 24ms;                                  /* i * --stagger per child */
}
@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-instant: 1ms; --dur-fast: 1ms; --dur-base: 1ms;
    --dur-slow: 1ms; --dur-slower: 1ms; --stagger: 0ms;
  }
  *, *::before, *::after { animation-duration: 1ms !important;
    animation-iteration-count: 1 !important; transition-duration: 1ms !important;
    scroll-behavior: auto !important; }
}
```

## Minimal working pattern (copy-paste)
```html
<ul class="menu" id="menu">
  <li style="--i:0"><a href="#">Overview</a></li>
  <li style="--i:1"><a href="#">Reports</a></li>
  <li style="--i:2"><a href="#">Settings</a></li>
</ul>
<button class="press">Save</button>
<style>
.menu li { opacity: 0; transform: translateY(-6px);
  transition: opacity var(--dur-fast) var(--ease-decelerate),
              transform var(--dur-fast) var(--ease-decelerate);
  transition-delay: calc(var(--i) * var(--stagger)); }
.menu.is-open li { opacity: 1; transform: translateY(0); }
.press { transition: transform var(--dur-instant) var(--ease-standard); }
.press:active { transform: scale(.96); }
@media (prefers-reduced-motion: reduce) {
  .menu li { transition-delay: 0ms; transform: none; }
}
</style>
<script>
document.querySelector('.menu').classList.add('is-open');
</script>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| instant | 80–100ms | press feedback only |
| fast | 120–160ms | hover / focus |
| base | 180–220ms | default for everything else |
| slow | 250–320ms | spatial moves (drawers, modals) |
| slower | 400–520ms | page transitions; never in-product UI |
| decelerate | (0,0,0,1) family | entrances |
| accelerate | (.3,0,1,1) family | exits |
| emphasized | overshoot ≤ 1.2 | one curve, one moment per view |
| stagger | 20–30ms; cap 8 children | total ≤ 300ms |
| properties | opacity, transform | nothing else, ever |

## Common mistakes (✕ hard rules)
- ✕ Raw `transition: all .3s ease` — `all` animates layout properties you didn't intend
- ✕ Animating width/height/top/left/margin (jank; use transform or grid-rows trick deliberately)
- ✕ No `prefers-reduced-motion` handling, or hiding it behind a settings toggle nobody finds
- ✕ Symmetric easing (`ease-in-out`) on entrances — entering should decelerate, not cruise
- ✕ Stagger delays summing past ~300ms, or staggering > 10 items
- ✕ Overshoot/spring easing on functional UI (reads as cartoon; reserve for delight moments)
- ✕ Motion that doesn't map to a state change (gratuitous fades on already-visible content)

## Definition of done
- [ ] Five `--dur-*` + four `--ease-*` tokens defined; zero raw ms/beziers in components
- [ ] Every animated property is `opacity` and/or `transform`
- [ ] Entrances decelerate, exits accelerate, mode switches standard
- [ ] `prefers-reduced-motion: reduce` zeroes durations and delays; verified with OS setting
- [ ] Stagger ≤ 24–30ms × ≤ 10 children; total cascade ≤ 300ms
- [ ] Directionality matches spatial origin (panels enter from their docked edge)
- [ ] No infinite animations in content; focus order unaffected by motion

## Related paradigms
- `scroll-motion` — the scroll-driven counterpart; consumes these same tokens
- `elevation-depth` — hover lift pairs `--dur-fast` with a shadow-level crossfade
- `icon-systems` — icon micro-animations (check draw, chevron rotate) use `--dur-fast`
- `hairline-rules` — rules that fade/scale in on section reveal use `--dur-slow`

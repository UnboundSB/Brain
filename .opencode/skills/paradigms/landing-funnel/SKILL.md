---
name: landing-funnel
description: "Conversion landing-page architecture — AIDA mapped to sections: hero (headline=outcome, subhead=mechanism, primary CTA), social proof, problem/agitation, solution/features, objection handling, final CTA. Use when building or auditing a SaaS/product landing page, pricing page, or waitlist/signup page. Covers headline formulas, CTA hierarchy, F/Z-pattern flow, sticky mobile CTA."
triggers: [landing page, landing funnel, conversion page, saas landing, hero section, cta hierarchy, aida, product page, signup page, waitlist]
license: MIT
metadata:
  tags: [paradigm, layout, frontend, css]
---

# landing-funnel

> One-line truth: a landing page is not sections, it is a single argument in sequence — every section either advances the sale or gets cut.

## When to use it
- SaaS, app, course, event, waitlist/signup pages with ONE primary conversion goal
- Paid-traffic destinations where bounce costs money
- Redesigns where the page "looks fine" but trial/signup conversion is weak

## When NOT to (and what to use instead)
- Documentation / content-dense reference pages → `scan-patterns` (F-pattern editorial layout)
- Multi-product marketing homepages → modular `bento-grid` of entry points
- Pure brand/campaign pages with no single CTA → `editorial`-style storytelling, not a funnel
- Checkout flows → standard form UX, not persuasion copy

## The exact recipe (ordered)
1. **Name the ONE conversion action** (trial, demo, signup). Everything on the page serves it.
2. **Hero**: headline = outcome (what they get), subhead = mechanism (how it works, one line), one primary CTA, one ghost secondary. No nav clutter beyond logo + 1-2 links.
3. **Social proof strip** immediately under the hero: logos OR a hard metric ("12,400 teams ship weekly"). One line, no paragraphs.
4. **Problem / agitation**: 2-3 sentences naming the pain in the reader's words. Agitate cost of doing nothing.
5. **Solution / features**: 3-5 max. Each feature = outcome-first headline + one-line mechanism + icon/visual. Resist feature lists.
6. **Objection handling**: FAQ (4-6 questions) or a comparison table. Preempt price, security, switching cost, "will this work for me".
7. **Final CTA block**: repeat headline outcome + primary CTA. Same words as hero CTA — recognition, not novelty.
8. **Pattern pass**: Z-pattern for sparse/visual pages (sweep logo→CTA→headline→CTA); F-pattern if copy-dense (left rail carries headline, CTA, proof); inverted pyramid (conclusion first, details after) everywhere.
9. **Mobile**: sticky bottom CTA bar appears after the hero scrolls out. Thumb-reachable, never covered by footer.

## Tokens (copy-paste)
```css
:root {
  --ink: #0f172a;            /* body text on light — 15.8:1 on #fff */
  --ink-dim: #475569;        /* secondary — 7.1:1 on #fff */
  --paper: #ffffff;
  --brand: #1d4ed8;          /* CTA — 6.3:1 on #fff */
  --brand-ink: #ffffff;      /* CTA text — ≥4.5:1 on --brand */
  --proof-line: #e2e8f0;
  --funnel-max: 1120px;
  --funnel-gap: clamp(4rem, 10vw, 7rem);
  --radius: 14px;
}
```

## Minimal working pattern (copy-paste)
```html
<main class="funnel">
  <header class="hero"><!-- ATTENTION -->
    <nav class="bar"><span class="mark">Northwind</span>
      <a class="ghost" href="#signup">Sign in</a></nav>
    <h1>Close the books in <em>one hour</em>, not five days.</h1>
    <p class="sub">Northwind auto-reconciles every account nightly, so Monday starts with answers.</p>
    <a class="cta" href="#signup">Start free trial</a>
    <p class="micro">No credit card · 14 days · cancel anytime</p>
  </header>
  <section class="proof"><!-- INTEREST -->
    <span>TRUSTED BY FINANCE TEAMS AT</span>
    <ul class="logos"><li>Helios</li><li>Cape & Co</li><li>Meridian</li><li>Aldgate</li><li>Brunswick</li></ul>
  </section>
  <section class="problem"><!-- DESIRE -->
    <h2>Month-end shouldn't eat your week.</h2>
    <p>Spreadsheets drift. Uploads stall. By the time the close lands, the numbers are already stale — and the board deck is due Thursday.</p>
  </section>
  <section class="features"><!-- DESIRE -->
    <h2>Answers, not busywork.</h2>
    <div class="grid">
      <article><h3>Nightly auto-recon</h3><p>Every account matched while you sleep; exceptions flagged by 7am.</p></article>
      <article><h3>Audit-ready trails</h3><p>Every adjustment linked to source docs — export in one click.</p></article>
      <article><h3>Live board view</h3><p>Stakeholders see the close live; no more status-chasing email.</p></article>
    </div>
  </section>
  <section class="objections"><!-- ACTION setup -->
    <h2>Fair questions.</h2>
    <details><summary>What does it cost?</summary><p>$49 per seat monthly; annual saves 20%. Volume pricing over 25 seats.</p></details>
    <details><summary>How long to onboard?</summary><p>Connect your ledger in 10 minutes; first auto-recon runs same night.</p></details>
    <details><summary>Is my data safe?</summary><p>SOC 2 Type II, AES-256 at rest, read-only ledger scopes. Export or delete anytime.</p></details>
  </section>
  <section class="final-cta" id="signup">
    <h2>Close the books in one hour.</h2>
    <a class="cta" href="#signup">Start free trial</a>
    <p class="micro">No credit card · 14 days · cancel anytime</p>
  </section>
</main>
<a class="sticky-cta" href="#signup">Start free trial</a>
<style>
.funnel { font-family: system-ui, sans-serif; color: var(--ink); max-width: var(--funnel-max); margin: 0 auto; }
.funnel section { padding: var(--funnel-gap) 1.5rem; text-align: center; }
.hero { min-height: 92svh; display: grid; align-content: center; justify-items: center; gap: 1.1rem; text-align: center; padding: 1.5rem; }
.hero h1 { font-size: clamp(2.2rem, 6vw, 4rem); line-height: 1.05; letter-spacing: -0.03em; max-width: 20ch; margin: 0; }
.hero h1 em { font-style: normal; color: var(--brand); }
.sub { font-size: 1.15rem; color: var(--ink-dim); max-width: 46ch; margin: 0; }
.cta { background: var(--brand); color: var(--brand-ink); padding: 0.9rem 2rem; border-radius: 999px; font-weight: 700; text-decoration: none; font-size: 1.05rem; }
.ghost { color: var(--ink-dim); text-decoration: none; font-weight: 600; }
.micro { font-size: 0.8rem; color: var(--ink-dim); margin: 0; }
.proof { border-block: 1px solid var(--proof-line); padding: 1.2rem 1.5rem; }
.proof span { font-size: 0.72rem; letter-spacing: 0.12em; color: var(--ink-dim); }
.logos { list-style: none; display: flex; gap: 2rem; justify-content: center; flex-wrap: wrap; padding: 0; color: var(--ink-dim); font-weight: 700; }
.features .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; text-align: left; }
.features article { border: 1px solid var(--proof-line); border-radius: var(--radius); padding: 1.4rem; }
.objections details { max-width: 640px; margin: 0 auto 0.6rem; text-align: left; border: 1px solid var(--proof-line); padding: 0.9rem 1.1rem; border-radius: var(--radius); }
.sticky-cta { display: none; }
@media (max-width: 720px) {
  .sticky-cta { display: block; position: fixed; left: 1rem; right: 1rem; bottom: 1rem; z-index: 50; text-align: center;
    background: var(--brand); color: var(--brand-ink); padding: 0.9rem; border-radius: 999px; font-weight: 700; text-decoration: none;
    box-shadow: 0 8px 30px rgba(29,78,216,.4); opacity: 0; pointer-events: none; transition: opacity .2s ease; }
  .sticky-cta.show { opacity: 1; pointer-events: auto; }
}
</style>
<script>
// Sticky mobile CTA shows after the hero CTA scrolls out of view,
// and hides again once the final signup section is visible.
const sticky = document.querySelector('.sticky-cta');
const heroCta = document.querySelector('.hero .cta');
const finalCta = document.getElementById('signup');
let heroGone = false, finalVisible = false;
const update = () => sticky.classList.toggle('show', heroGone && !finalVisible);
new IntersectionObserver(([e]) => { heroGone = !e.isIntersecting; update(); }, { threshold: 0 }).observe(heroCta);
new IntersectionObserver(([e]) => { finalVisible = e.isIntersecting; update(); }, { threshold: 0 }).observe(finalCta);
</script>
```

## Compressed reference
| knob | safe range | note |
|---|---|---|
| hero h1 size | clamp(2.2rem, 6vw, 4rem) | outcome ≤ 10 words |
| features | 3–5 | more = unfocused offer |
| primary CTA count | 1 visible per viewport | ghost secondary ok |
| social proof distance | ≤ 1 viewport below hero | never below features |
| section order | hero→proof→problem→solution→objections→final CTA | reorder only with data |
| sticky CTA | mobile only, appears post-hero | hide near footer signup |
| headline formula | "[Outcome] in [time/constraint], not [pain]" | verb-first, measurable |

## Common mistakes (✕ hard rules)
- ✕ Two competing primary CTAs above the fold (pick one action; ghost the rest)
- ✕ Headline about the product, not the outcome ("AI-powered ledger sync" → "Close the books in one hour")
- ✕ Feature-first copy ("Powerful reconciliation engine" instead of the result it produces)
- ✕ Social proof buried below features or omitted entirely
- ✕ Navigation with 6 links leaking attention away from the CTA
- ✕ CTA microcopy missing the reassurance (card required? time? cancel?) — put it adjacent
- ✕ Final CTA worded differently from hero CTA (recognition converts; novelty confuses)
- ✕ Sticky CTA covering the footer signup form on mobile

## Conversion checklist
- [ ] One goal, stated in the hero CTA verb (start / get / book)
- [ ] Headline = outcome; subhead = mechanism; both scannable in <5s
- [ ] Proof within one scroll of the hero (logos or a number)
- [ ] Pain section uses the reader's words, not internal jargon
- [ ] 3–5 features, outcome-first, each verifiable
- [ ] Objections answered (price, safety, effort, fit) before the final CTA
- [ ] Hero and final CTA identical copy; reassurance line adjacent to both
- [ ] Contrast ≥ 4.5:1 for all CTA/body text; tested at 320px width
- [ ] Sticky mobile CTA appears post-hero and hides at the footer
- [ ] No external assets required for first paint; hero LCP < 2.5s

## Definition of done
- [ ] Section skeleton matches hero → proof → problem → solution → objections → final CTA
- [ ] One primary CTA hierarchy verified at desktop and 320px
- [ ] All copy passes the "so what?" test line by line
- [ ] Contrast audit done on composited CTA colors, not just flat hex
- [ ] Sticky CTA wired to hero visibility and does not overlap footer

## Related paradigms
- `scan-patterns` — F vs Z vs inverted-pyramid placement inside each section
- `bento-grid` — proof/feature tiles as modular grid cells
- `tunnel-scroll` — immersive variant for product reveals (use sparingly on funnels)
- `stacking-cards` — feature walkthrough section inside the solution block

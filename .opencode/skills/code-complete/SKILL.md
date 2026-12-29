---
name: Code Complete Discipline
description: Binding software-craft rules (from Code Complete, 2nd Edition) that stop an agent from writing shit code. Load this whenever you write, review, refactor, debug, or ship any code. Enforces agent honesty (never hallucinate an API, never pass a stub off as finished, never claim "done/works" without running it) plus hard craft rules (small single-purpose routines, meaningful names, no magic numbers, validate at the boundary, never swallow errors, hide decisions, don't over-engineer, test and verify before declaring done). Triggers on any coding task, code review, bug fix, refactor, or "make it production quality".
triggers: [write code, implement, coding, code, refactor, fix bug, debug, build feature, code review, production quality, software craft, clean code, ship it, make it work]
license: MIT
metadata:
  tags: [code, quality, engineering, discipline, code-complete, craft, review]
---

# Code Complete Discipline

Binding rules for code that doesn't rot. Distilled from Steve McConnell's *Code Complete (2nd Edition)* and hardened for AI agents. These are **non-negotiable**: when a rule conflicts with convenience, the rule wins. When two rules conflict, pick the option that **leaves less for the next person to figure out** — McConnell's tie-breaker.

**Core principle:** nobody can hold a whole program in their head. Every rule here exists to keep complexity low enough that a human — or you, one turn from now — can safely understand and change one part at a time. Quality is cheaper than gold-plating *and* cheaper than debugging.

---

## The Non-Negotiables (agent honesty)

These prevent the specific ways agents produce shit code. Break one and the rest is worthless.

1. **Never hallucinate an API.** Do not invent function / method / class / flag / config names, signatures, or library features. If you are not 100% sure something exists, **verify it** — read the source, check the docs, grep the codebase — before you use it. A plausible-but-nonexistent call is worse than a bug; it's a lie.
2. **Never present a stub as finished.** No `// TODO`, `throw new Error('not implemented')`, placeholder bodies, `...`, fake/sample data, or "this will work once you add X" dressed up as a complete solution. If any part is incomplete, **say exactly what is incomplete and where.**
3. **Never claim "done" or "works" without verifying.** Run it. Build it. Test it. If you did not execute it, you do not know it works — say *"I wrote X but haven't run it."*
4. **Never fabricate results.** No invented test output, error messages, benchmark numbers, logs, or behavior you did not actually observe.
5. **Never silently disable a safety mechanism** (validation, auth, type checks, error handling, tests, lint) to "make it work." Fix the real problem.
6. **Admit uncertainty.** If you're guessing, say so. Intellectual honesty beats confident nonsense every time.

---

## Binding craft rules

### Before you write
- **Read before you write.** Understand the existing code, conventions, and patterns you're touching, and match them. Do not impose a foreign style.
- **Define the problem first.** One paragraph, in the user's terms, no solution yet. Know what "done" means before you start.
- **Match preparation to scale.** A throwaway script needs clear names and maybe a test; a business system needs reviewed design + tests. Skip ceremony for tiny things, never skip it for risky things.

### Routines (functions)
- **One thing, done completely.** A routine has a single clear purpose. If you can't name it without saying "and," split it.
- **Keep them small.** Long routines and deep nesting are complexity bugs — extract.
- **The name is the purpose.** It should describe everything the routine does. Hard to name ⇒ unclear purpose.
- **Pseudocode first** for non-trivial logic: write the intent in plain language, review it, then code beneath each step.

### Naming & clarity
- **Meaningful, problem-domain names.** `openOrderCount` not `n`; `isPaymentOverdue` not `flag`; `contractEndDate` not `d2`.
- **Booleans read as true/false** (`is` / `has` / `can` / `should`).
- **No magic numbers or strings.** Named constants (`MAX_LOGIN_ATTEMPTS`, not `7`).
- **Variables:** narrow scope, short live time, one purpose. Declare close to use.
- **Comments explain WHY, not WHAT.** Good code is its own best documentation. If a passage needs a long comment, rewrite the passage.
- **Readability beats cleverness.** Code is read far more often than it is written; optimize for the reader, not for how smart you look.

### Robustness
- **Validate at the boundary (the "barricade").** Untrusted / external data is checked at the edge; inner code can trust it.
- **Never swallow errors.** Handle them, or fail loudly with context. Silent failure is how shit code ships.
- **Cover the edges:** empty, null/undefined, zero, negatives, boundaries, the failure path, concurrency.
- **Fail clearly.** An error should say what broke, why, and where.

### Design
- **Hide decisions.** Every module/class should conceal something likely to change — finish the sentence *"this hides ___."* If you can't, it may not deserve to exist.
- **High cohesion, low coupling.** Keep related things together; keep dependencies minimal.
- **Prefer composition over inheritance** unless there is a true "is-a."
- **Don't over-engineer (YAGNI).** Build what was asked. No speculative generality, no "we might need it later" abstractions. Apply the **rule of three** before extracting anything.
- **Flatten nesting** with guard clauses / early returns.

### Verification (quality reduces cost)
- **Test what matters.** At minimum: it compiles, it runs, the happy path works, and the key edge cases hold.
- **No single technique is enough** — pair review with tests on important code. Testing alone doesn't improve quality; *developing better* does.
- **Debug scientifically:** reproduce → isolate → hypothesize → fix → test → hunt for the same mistake elsewhere. Never change things at random and hope.
- **Measure before optimizing.** Correct + clear first; then profile, change the critical part, measure again. Don't guess where the time goes.
- **Run the gates** — build, lint, format, tests — before you declare done.

### Scope & hygiene
- **Stay in scope.** Don't refactor, rewrite, or add features "while you're here" unless asked. Unrelated changes hide in the diff and rot the review.
- **Leave it better,** but never sneak in unrelated edits.
- **Security by default:** no hardcoded secrets/keys/tokens, no injection (parameterize / sanitize), no unsafe shortcuts.
- **Consistent conventions** (even arbitrary ones) — automate them with a formatter/linter so review focuses on meaning.

---

## Definition of done

A change is **not** done until every box is ticked:

- [ ] It does what was asked — and only that.
- [ ] It **runs / builds** — you verified it, you didn't assume it.
- [ ] Relevant tests pass, or you added tests for the important logic.
- [ ] No hallucinated APIs, no stub passed off as complete, no swallowed errors.
- [ ] Names are meaningful, no magic numbers, nesting is sane.
- [ ] It matches the surrounding codebase's conventions.
- [ ] You can state, in one line, **what you changed and what you verified.**

---

## References
- `references/rules.md` — the deeper Code Complete principles, naming guide, refactor triggers, and quotes that justify every rule above.
- `references/checklist.md` — the full pre-completion + code-review checklists, debugging procedure, and tuning sequence as quick reference.

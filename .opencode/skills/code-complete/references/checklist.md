# Code Complete — quick-reference checklists

Print these mentally before you ship. If a box fails, it's not done.

## Pre-completion checklist (run before you say "done")

**Honesty (do this first — it's disqualifying if it fails)**
- [ ] Every API / function / flag / config I used **actually exists** (verified, not recalled).
- [ ] No stub, `TODO`, placeholder, `...`, fake data, or "will work once you add X" passed off as complete.
- [ ] I **ran / built / tested** it. I am not claiming it works on faith.
- [ ] I did not invent any test output, error, log, or metric.
- [ ] I did not disable validation / auth / type-checks / error-handling / tests to make it pass.
- [ ] Anything incomplete is **explicitly called out** to the user.

**Correctness**
- [ ] It does what was asked — and only that (no scope creep).
- [ ] Happy path works.
- [ ] Key edge cases handled: empty, null/undefined, zero, negative, boundaries, failure path.
- [ ] Errors are handled or surfaced with context — none swallowed.

**Craft**
- [ ] Each routine does one thing and is named for that purpose.
- [ ] Names are meaningful and problem-domain (no `n`, `flag`, `d2`, `tmp2`).
- [ ] No magic numbers/strings — named constants instead.
- [ ] Variables: narrow scope, declared close to use, single purpose.
- [ ] Nesting is flat (guard clauses / early returns), not a pyramid.
- [ ] Comments explain WHY, not WHAT. No comment is standing in for bad code.
- [ ] No duplicated logic (rule of three before abstracting; no speculative generality).
- [ ] Matches the surrounding codebase's conventions and style.

**Safety**
- [ ] No hardcoded secrets / keys / tokens.
- [ ] External input validated at the boundary; queries parameterized / sanitized (no injection).
- [ ] No unsafe shortcut that "works for now."

**Gates**
- [ ] Build passes. Lint passes. Formatter applied.
- [ ] Relevant tests pass (or I added tests for the important logic).
- [ ] I can state in one line: **what I changed and what I verified.**

## Code-review checklist (when reviewing someone else's / your own diff)
- [ ] Does each routine have a single, clear purpose?
- [ ] Do names describe meaning, not mechanism?
- [ ] Is each variable single-purpose and small-scoped?
- [ ] Are there unexplained literal numbers or strings?
- [ ] Is there deep nesting that could be flattened or extracted?
- [ ] Do comments explain why, instead of what?
- [ ] Is external data validated at a defined border?
- [ ] Would a likely change affect one place only? (information hiding)
- [ ] Is anything over-engineered / speculative (YAGNI)?
- [ ] Are there hallucinated or unverified APIs?
- [ ] Is anything a stub presented as finished?

## Scientific debugging procedure (when something's broken)
1. **Stabilize** — make the error reproduce reliably.
2. **Gather data** — locate the source; read the actual error/log.
3. **Hypothesize** — write down the suspected cause *before* changing anything.
4. **Test the hypothesis** — confirm or reject it.
5. **Understand fully**, then fix the root cause (not the symptom).
6. **Test the fix.**
7. **Hunt siblings** — where else could this same misunderstanding exist?

> Never change code at random and hope. That is the most expensive way to work.

## Performance tuning sequence
1. Clear, correct, modular code first.
2. Performance insufficient? Save a working version.
3. **Measure** — find the real critical points.
4. Fix design / data structures / algorithms before line-level tweaks.
5. Measure after each change; revert anything that doesn't help.

## The tie-breaker
When two rules conflict, or a rule fights convenience:
> **Choose the option that leaves less for the next person to figure out.**

And when in doubt about whether code is "good enough": *good code is its own best documentation* — if you have to explain it, it isn't yet.

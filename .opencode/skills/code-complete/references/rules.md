# Code Complete — the principles behind the rules

Grounded in Steve McConnell, *Code Complete, 2nd Edition* (2004). This is the "why" behind the binding rules in `SKILL.md`. Read it when a rule feels arbitrary or when two rules conflict.

## The one-sentence thesis

> Software construction is a craft that can be studied and improved, and nearly all of its good practices — from design and naming to reviews and testing — serve one purpose: **keeping complexity low enough for the human mind to manage.**

Every rule in the skill reduces "how much you must hold in your head at once." When rules conflict, ask: *which option leaves less to think about?*

## The 7 key ideas (and the rule each one drives)

### 1. Managing complexity is the primary technical imperative
No one holds a modern program in their head. Technical failures come from software growing so complex that nobody knows what a change affects. **Essential complexity** belongs to the problem (divide and organize it); **accidental complexity** is added by our tools/choices (hunt it down).
→ *Drives: small routines, clear names, encapsulation, limited scope, consistent layout — and "don't over-engineer."*

### 2. Prepare before you build
A defect introduced in requirements/architecture gets more expensive the later it's found, because more work is built on top. Match preparation to size and risk. Skipping it because everyone's eager to code is a common, costly mistake.
→ *Drives: define the problem first; read before you write; match ceremony to scale.*

### 3. Design is iterative and should hide decisions
Design is messy and yields a neat result — trade-offs and heuristics, not a formula. **Information hiding** (Parnas): ask what each module conceals (a data format, a business rule, a dependency, anything likely to change). Keep the secret well and a change stays in one place. Favor containment over inheritance unless there's a true "is-a."
→ *Drives: "this class hides ___"; high cohesion / low coupling; composition over inheritance; sketch two designs before choosing.*

### 4. Write routines that do one thing and defend themselves
The best routines have strong **functional cohesion** — one thing, done completely. The name should describe everything it does; difficulty naming it signals an unclear purpose. Use the **Pseudocode Programming Process**. Add **defensive programming**: validate outside data at the border (**the barricade**), use assertions for conditions that must never happen. Choose protection deliberately — excessive checks add complexity too.
→ *Drives: one-thing routines, pseudocode-first, validate at the boundary, assertions inside.*

### 5. Code is read far more often than it is written
Readability is an economic decision, not taste. Convenience for the reader beats convenience for the writer. Names carry most of the burden; replace magic numbers with named constants; declare variables close to use with short live times; layout should show logical structure; comments explain intent, not the code. If a passage needs a long explanation, rewrite it. Consistent conventions free attention for real problems.
→ *Drives: meaningful names, no magic numbers, narrow scope, WHY-comments, readability > cleverness, automate conventions.*

### 6. Quality reduces cost, and no single technique is enough
Improving quality reduces development cost — debugging and rework consume most of a project. The "fast vs. good" choice is usually false. **Testing alone is not sufficient**; inspections, reviews, pair programming, unit and system tests each catch different defects and complement each other. Debug **scientifically**: stabilize, locate, hypothesize, test, understand, fix, then look for similar errors. Random changes made in hope are among the most expensive ways to work.
→ *Drives: test + review together, scientific debugging, verify before claiming done, measure before optimizing.*

### 7. Character and judgment matter more than raw intelligence
The traits that count: humility, curiosity, intellectual honesty, communication, and a constructive laziness that automates tedium. We practice reviews and small routines *because our minds are limited* — it takes humility to accept that. Optimize only after measurement. Program *into* a language, not just *in* it. Avoid dogma; methods are tools.
→ *Drives: admit uncertainty, never fabricate, measure before optimizing, no dogma, humility about limits (the agent-honesty rules).*

## Pseudocode Programming Process
1. **Define** the problem the routine solves — inputs, outputs, errors.
2. **Name** the routine clearly.
3. **Write** the intent in plain language, free of syntax.
4. **Review** the pseudocode; try alternatives.
5. **Turn** it into comments and add code beneath each.
6. **Check** it mentally, compile it, step through it, test it.
7. **Clean up** leftovers; repeat if needed.

## Levels of design (work at one level at a time)
1. Software system → 2. Subsystems/packages → 3. Classes → 4. Data and routines → 5. Internal design of each routine.
Don't mix concerns across levels in one pass. Restrict communication between subsystems or the division buys nothing.

## Desirable characteristics of a design
| Characteristic | Meaning | Quick check |
|---|---|---|
| Minimal complexity | Simple, easy to understand | Can you ignore the rest while working on one part? |
| Ease of maintenance | Obvious to the next programmer | Would a newcomer find where to change it? |
| Loose coupling | Few connections between parts | How many files change together? |
| Extensibility | Parts change without breaking others | Is the likely change isolated? |
| Reusability | Parts serve other systems | Are there hidden dependencies? |
| Leanness | Nothing superfluous | What could be removed? |
| Stratification | Consistent layers | Can each level be understood alone? |

## Naming guide
| Situation | Weak | Stronger | Why |
|---|---|---|---|
| Quantity | `n` | `openOrderCount` | states what is counted |
| Boolean | `flag` | `isPaymentOverdue` | reads as true/false |
| Date | `d2` | `contractEndDate` | gives role + meaning |
| Routine w/ result | `calc()` | `monthlyInterest()` | describes the value returned |
| Routine w/ action | `handleStuff()` | `sendRenewalNotice()` | verb + object |
| Constant | `7` | `MAX_LOGIN_ATTEMPTS` | replaces a magic number |

## Reasons to refactor (signals)
- Code duplicated in more than one place.
- A routine is too long or a loop deeply nested.
- A class has poor cohesion / gathers unrelated duties.
- A parameter list has grown too long.
- One change demands parallel changes in several classes.
- Related data always travel together but have no class.
- A hard passage is explained by a comment instead of rewritten.

> Refactor for these reasons **when the task calls for it** — but stay in scope (don't refactor unrelated code "while you're here").

## Code tuning sequence
1. Write clear, correct, modular code **first**.
2. If performance is insufficient: save a working version.
3. **Measure** to find the critical points.
4. Consider design, data structures, algorithms **before** line-level tuning.
5. After each change, **measure again**; undo what doesn't help.

## Match practice to project
- **Small personal tool:** clear names, a few tests, little formal prep.
- **Business system:** defined problem, reviewed architecture, unit tests, regular reviews.
- **Safety-critical system:** formal requirements, inspections, several test levels, strict change control.

## Key quotes
> "Good code is its own best documentation."

> "Testing by itself does not improve software quality. Test results are an indicator of quality, but in and of themselves, they don't improve it."

> "If you want to improve your software, don't test more; develop better."

## A note on the agent-honesty rules
McConnell's chapter on programmer character (humility, intellectual honesty) is the seed for the **Non-Negotiables** in `SKILL.md`. An agent that hallucinates an API, fakes a stub, or claims "done" without running it is failing the exact test McConnell means: *do you honestly know what your code does and whether it works?* The craft rules are useless if the honesty rules are broken.

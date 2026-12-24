# rule.forbid.unframed-repeat-patterns

## .what

never leave two or more aspects of a system with a similar pattern and disjoint implementations. on the second instance, declare the frame: its constraints and its suppliables (`define.abstraction.level=frame._`). refit both to it, so the next instance is instantiated, not designed.

and never design work that fits no extant frame without a stop to ask why it does not fit.

## .why

- two designs for one pattern: a reader learns each from zero, and each keeps only the invariants its author thought of
- the third instance copies one of the two, or invents a third
- a frame makes the next instance simpler: fewer choices, less code, a review against a known pattern (`philosophy.frame-driven-architecture`)
- work that fits no frame is often a misread, or a frame broken: the misfit is the earliest sign

## .the smell

- two syncs, two importers, two approval flows, two retry loops, each written alone
- "this one is like that one, but…" in a design, with no pattern named
- a second instance built by copy of the first, then bent
- an operation no sanctioned verb names; an event that is not a version of its entity; a contract in no namespace
- a design that opens with a blank page where the repo has a frame for its kind

## .the test

1. *which extant frame is this an instance of?* named → instantiate it: supply its suppliables, add none, keep its constraints. none → say why: a misread, a break, or a new pattern
2. *is there another aspect of the system with this pattern?* yes, built another way → the frame is owed now

## .the cure

1. set the instances side by side; list what is the same and what differs
2. name the pattern; declare the constraints, and the suppliables with the kind of shape each takes
3. declare its three mechanisms: its instantiation, its enforcement, its registration (`define.abstraction.level=frame._`)
4. refit each instance. one that needs a flag to fit → the frame is wrong; look again
5. record the frame where the next author meets it: a brief, a type, a lint

## .what is not a break

- one instance alone: no pattern yet. write it plainly
- two cases alike in code and unlike in domain: no common name, no frame
- a shared body with a switch per case is not the cure; it is the defect `rule.prefer.wet-over-dry` (mechanic) warns of. a frame shares constraints and suppliables, never a body (`define.abstraction.level=_.example=negative.a-shared-body-taken-for-a-frame`)

## .enforcement

- a third instance of a pattern added while two disjoint implementations stand = **blocker**
- a second instance built in a design disjoint from the first, with no frame declared and no reason recorded = **nitpick**
- a design that fits no extant frame, with no account of why = **nitpick**

what a frame owes once declared is graded by its own rules: a flag per instance (`rule.forbid.constraints-that-vary-by-instance`), a fork (`rule.forbid.forked-instances`), machinery built too soon (`rule.forbid.machinery-before-the-third-instance`).

## .note

no found case is recorded beside this rule.

## .see also

- `philosophy.frame-driven-architecture` — the stance
- `define.abstraction.level=frame._` — the construct of a frame: its constraints, its suppliables, its instances
- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation` — to take a frame as given, never fork it
- `catalog.of=tactic.abstraction._` — the rules for a frame's construct, by attribute and by mechanism
- `philosophy.constraints-shrink-the-space` (domain.constraints)
- `rule.require.get-set-gen-verbs` (mechanic) — one frame, enforced

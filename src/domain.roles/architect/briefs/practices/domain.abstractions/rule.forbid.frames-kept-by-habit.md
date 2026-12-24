# rule.forbid.frames-kept-by-habit

## .what

never leave a frame declared nowhere. a pattern that every author follows "because that is how we do it" gets a record: its constraints, its suppliables, and its three mechanisms, where the next author meets it (`define.abstraction.level=frame._`).

## .why

- a new author, human or robot, cannot see a habit. they build an instance that differs, and no one can say which constraint it broke
- a habit has no enforcement: no type, no host, no lint, no rule a reviewer loads
- a habit drifts. each author recalls it a little differently, and the instances diverge with no change on record
- a frame is a constraint on the space of designs; a constraint declared nowhere shrinks no space (`philosophy.constraints-shrink-the-space`, domain.constraints)

## .the smell

- "we always do it this way" in a review, with no brief, type, or lint to cite
- a pattern learned by a read of three instances
- two authors who each describe the pattern, and disagree on one part
- a newcomer's instance refused in review for a reason written nowhere

## .the test

*could an author with no history in the repo build a conformant instance from the record alone?* yes → declared. no → kept by habit.

## .the cure

1. name the pattern, in domain words
2. declare its constraints, and its suppliables with the kind of shape each takes
3. declare its instantiation, its enforcement, and its registration
4. record it where the next author meets it: a brief, a type, a lint

## .what is not a break

- one instance alone: no pattern yet
- a taste that no instance depends on: say it is a taste, and let it go

## .enforcement

- a pattern with three or more instances and no record of its constraints and suppliables = **blocker**
- a review concern that cites a frame with no record to point at = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — what a record of a frame carries
- `rule.forbid.unframed-repeat-patterns` — when a frame is owed
- `rule.forbid.unenforced-frames` — a record alone is not yet an enforcement
- `rule.forbid.implicit-invariants` (domain.constraints) — the same defect, for one invariant

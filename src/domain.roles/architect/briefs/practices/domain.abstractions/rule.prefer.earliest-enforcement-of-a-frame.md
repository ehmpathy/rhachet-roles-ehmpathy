# rule.prefer.earliest-enforcement-of-a-frame

## .what

prefer the earliest rung that can keep each constraint of a frame: the type before the host, the host before a lint or a hook, a lint or a hook before review.

| rung | catches a break | costs |
|---|---|---|
| the type of an instance | as the author types | least to run; some care to write |
| the host | by construction: the instance has no code for it | a host to build and keep |
| a lint, a hook, a fresh generator run | at commit, or in ci | a check to write |
| a rule a reviewer loads | at review | a reviewer's care, each time |

## .why

- an earlier rung costs the author less: a red line in the editor, against a round of review
- a structural rung keeps the constraint for every instance, with no one's care. an operational rung keeps it for the instances that were checked
- review is the rung that tires. a constraint a type could keep, left to review, is kept until the day the reviewer is new

## .the smell

- a review rule that says "the object must have field x", where a type could require it
- a lint for an order of steps that a host could own
- a constraint cited in three reviews of three instances
- a suppliable documented as "one of a, b, c", typed as text

## .the test

*for each constraint: could a rung above this one keep it?* no → it sits at the earliest. yes → a move up is owed, where its cost is repaid.

## .the bound

the earliest rung is not free. a host is machinery, and machinery waits for the third instance (`rule.forbid.machinery-before-the-third-instance`). a type is cheap at any count. at two instances a review rule is the right rung; at three, look up the ladder.

## .enforcement

- a constraint kept by review that a type could keep = **nitpick**
- a constraint kept by a lint or a hook that an extant host could own = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — enforcement, the second mechanism
- `define.constraint.grain=enforcement` (domain.constraints) — prefer the earliest
- `rule.forbid.unenforced-frames` — the floor: at least one rung
- `rule.prefer.prevent-over-correct` (ergonomist) — the same ladder, for a human at a surface

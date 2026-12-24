# rule.forbid.unenforced-frames

## .what

never leave a frame with enforcement `none`. every frame has at least one rung that asserts its constraints are kept (`define.constraint.grain=enforcement`, domain.constraints):

| rung | for a frame |
|---|---|
| structural, by compilation | the type of an instance |
| structural, by abstraction | a host that leaves the instance no way to break it |
| operational, at devtime | a lint, a hook, a rule a reviewer loads, a fresh run of a generator, compared |

a brief that describes the frame is a declaration. it is not an enforcement until a rule a reviewer loads cites it.

## .why

- a frame is a constraint, and a constraint costs an enforcement. without one, each instance is kept only by its author's care
- the instances drift, one small departure at a time, and no check reports the first
- a robot handed an unenforced frame meets no refusal when it departs from it

## .the smell

- a frame with a brief, and no type, host, lint, hook, or rule
- "frames we own" lists `enforcement: none` for it
- instances that differ in ways no one chose
- a review that caught a departure only because one reviewer knew the pattern

## .the test

*an instance breaks a constraint of this frame. what refuses it, and when?* a named check → enforced. "a reviewer would notice" → not enforced.

## .the cure

1. list the constraints of the frame
2. for each, pick the earliest rung that fits (`rule.prefer.earliest-enforcement-of-a-frame`)
3. at the least, write the rule a reviewer loads, and name it in the frame's record

## .what is not a break

- a frame at two instances, declared, kept by a review rule: that is a rung
- a constraint that one rung keeps for every instance; it needs no second

## .enforcement

- a declared frame with no rung of enforcement = **blocker**
- a frame whose only record of its enforcement is "by review", with no rule to load = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — enforcement, the second mechanism
- `define.constraint.grain=enforcement` (domain.constraints) — the rungs in full
- `rule.forbid.frames-kept-by-habit` — the step before: a frame with no record at all
- `rule.prefer.earliest-enforcement-of-a-frame` — which rung

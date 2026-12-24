# rule.forbid.partial-instances

## .what

never leave a required suppliable of a frame unsupplied, with the gap covered elsewhere: a stub that throws, a body that does naught, a caller that knows not to ask.

## .why

- any instance must fit where another did. a partial one fits only where its gap is never reached, and a caller must know which
- the gap moves into the callers: each branches on the instance, and the frame bought naught (`rule.forbid.suppliers-that-leak-past-their-adapter`)
- a stub passes the compiler, so the earliest enforcement reports all is well

## .the smell

- an adapter whose `set` is `throw new Error('not implemented')`
- a suppliable supplied with an empty body, or a constant, to satisfy the type
- a caller that checks which instance it has before it calls
- a guard declared with no check in it
- a comment: "not needed for this supplier"

## .the test

*could this instance take the place of any peer, with no change to a caller?* yes → whole. no → partial.

## .the cure

sort the gap:

1. the instance can supply it → supply it
2. the suppliable is optional in truth, for several instances → declare it optional in the frame, and say what the frame does when it is empty
3. the instance cannot supply it, and the frame requires it → it is not an instance of this frame. a narrower frame may fit: one with only the suppliables it can supply

## .what is not a break

- an optional suppliable, declared so in the frame, left empty
- a fake for a test that supplies each required suppliable in memory

## .enforcement

- a required suppliable supplied with a stub, an empty body, or a throw = **blocker**
- a caller that branches on the instance to avoid a gap = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation` — supply every required suppliable, add none
- `rule.forbid.forked-instances` — the other way an instance falls short
- `rule.forbid.failhide` (mechanic) — a body that does naught and reports success

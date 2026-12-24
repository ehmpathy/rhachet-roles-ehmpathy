# rule.forbid.forked-instances

## .what

never build an instance that alters, skips, or adds to the constraints of its frame. an instance supplies the suppliables, and takes the rest as given.

## .why

- a fork is read as an instance and behaves as its own design: the reader's trust in the frame is what misleads them
- the fork leaves the frame's enforcement. the invariants the frame keeps for every instance are no longer kept for this one
- a change to the frame reaches every instance but the fork, or breaks it
- the real question never gets asked: does the frame fit this case, or not?

## .the smell

- a copy of a host, with one edit, used for one instance
- an instance that reaches into the internals of its host (`rule.forbid.multiplicative-composition`, domain.constraints)
- a patch applied over the library that carries the frame
- a wrapper around the frame that undoes one of its checks
- an instance that does a step of the frame itself, "because ours is special"

## .the test

*is every difference between this instance and its peers inside a declared suppliable?* yes → an instance. no → a fork.

## .the cure

1. list each place the instance departs from the constraints
2. the frame fits the case → conform; move each departure into a suppliable, or drop it
3. the frame lacks one suppliable a real case needs → propose it to the frame, for every instance
4. the frame does not fit the case → it is not an instance. write it plainly, beside the frame, and say why

## .what is not a break

- a case the frame does not fit, built apart from it under its own name, with the reason on record
- an optional suppliable left empty

## .enforcement

- an instance that alters, skips, or adds to a constraint of a frame that fits its case = **blocker**
- a copy of a frame's machinery kept for one instance = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation` — to take a frame as given
- `catalog.of=tactic.abstraction.level=shape.kind=_.verb=use.tactic=barrier` — the same move, on one shape
- `rule.forbid.partial-instances` — the other way an instance falls short
- `rule.forbid.frames-patched-past-their-fit` — where many forks point

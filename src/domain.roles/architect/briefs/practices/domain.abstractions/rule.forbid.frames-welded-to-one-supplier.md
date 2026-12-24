# rule.forbid.frames-welded-to-one-supplier

## .what

never build an outer frame that works with only one instance of an inner one. where a frame leans on another frame, it declares a suppliable whose kind is that inner frame, so any instance of it fits.

## .why

- the inner frame was built so its instances are interchangeable. an outer frame that names one of them throws that away for all it touches
- a test cannot hand in a fake; the outer frame runs only with the real one
- the two frames can no longer change apart: one large frame has fixed what should have been a suppliable
- parts combine only through what each declares (`rule.require.compose-additively`, domain.constraints)

## .the smell

- a cache wrapper that imports the dynamodb cache by name
- a host that builds its own client of one supplier inside
- a frame published as `-with-stripe`, `-for-postgres`, where its work has no need of either
- an option such as `provider: 'x'` with one legal value
- an outer frame that reaches into fields only one inner instance has

## .the test

*could a second instance of the inner frame be handed to this one, with no edit to it?* yes → composed. no → welded.

## .the cure

1. name the inner frame the outer one leans on, by its contract
2. declare a suppliable of that kind in the outer frame
3. hand the instance in, through `context` or the declared object (`rule.require.dependency-injection`, mechanic)
4. remove each use of what only the one instance has; a real need for it → the inner frame's contract is short, and is extended for every instance

## .what is not a break

- a default instance, where any other may be supplied in its place
- a frame whose whole purpose is one supplier: an adapter is welded to its supplier by definition
- an inner frame with one instance only, and no second in sight: no suppliable is owed yet (`rule.forbid.speculative-suppliables`)

## .enforcement

- an outer frame that imports or builds one instance of an inner frame, where that frame has two or more = **blocker**
- an outer frame that reads what only one inner instance has = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=composition` — the tactic
- `define.abstraction.level=_.example=positive.decoration-by-wrapper-with-an-adapter-suppliable` — a wrapper that takes any cache
- `rule.require.compose-additively`, `rule.forbid.multiplicative-composition` (domain.constraints) — the same move, on shapes
- `rule.forbid.untyped-suppliables` — the suppliable declares the inner frame as its kind

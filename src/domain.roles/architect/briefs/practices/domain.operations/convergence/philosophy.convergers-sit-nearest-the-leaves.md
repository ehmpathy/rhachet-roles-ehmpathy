# philosophy.convergers-sit-nearest-the-leaves

> put the converger as close to the leaf as it can go, and no lower than where the identity is known.

a converger turns a declared end into steps (`define.converger`). where it sits in the call tree decides how much of the system is declarative.

## .why as low as possible

- **all above it is declarative with no work of its own.** an operation that calls only convergers inherits convergence. the lower the converger, the larger the part of the system that never reasons about a retry, a replay, or a step
- **the compare must sit next to the act.** the gap between "read what is" and "take the step" is the window in which the world moves. a step decided two layers up was decided against a record that may be gone
- **one home for the compare.** one converger per remote act, at the lowest point, serves every caller. set higher, each caller path builds its own, and the next caller skips it
- **the atoms stay recomposable.** orchestrators compose convergers in any order and re-run them at will (`philosophy.domain-as-a-garden`)
- **the supplier can change beneath it.** only the converger knows what the supplier lacks; a vendor swap touches one operation

## .why no lower

a converger needs an identity to compare by, and, where the supplier keeps none, a record of ours. the raw sdk communicator has neither: it knows no domain object and no dao. a converger pushed down into the sdk must either reach up for our storage, or do without the key.

so the floor is the operation directly above the raw call:

| the supplier | the converger sits | its grain |
|---|---|---|
| keeps the key and answers a read | in the one communicator that wraps it | communicator |
| keeps neither | in the orchestrator that pairs our dao with the raw sdk | orchestrator |

## .the test

- above the converger: does any operation name a step (`create`, `send`, a delta)? → the converger sits too high; move it down
- below the converger: does the raw call read our storage, or decide whether to act? → the converger sits too low; lift it out

## .see also

- `define.converger` — the term
- `catalog.of=tactic.converger._` — the tactics, by facet and enforcer
- `rule.forbid.imperative-escalations` — a step above its converger, or deferred
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` — why declare at all, with precedent

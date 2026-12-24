# philosophy.contracts-insulate-complexity.lesson=creepage

## .the physical fact

two distances are measured between two conductors:

- **clearance** — the shortest path through the air
- **creepage** — the shortest path along the surface of the insulator

a design must pass both. a part with ample clearance still fails in service when its creepage is short, since dirt and moisture collect on the surface and turn it into the path of least resistance.

## .the lesson

a contract has two paths as well:

| path | what it is | who checks it |
|---|---|---|
| declared (clearance) | the fields, the types, the named errors | the compiler, the schema, the review of the diff |
| surface (creepage) | what a caller can observe that no one declared: sort order, error text, a default, latency, the format of an id, which call came first | no one, unless asked |

a review that reads only the declared path passes a contract that leaks along its surface. and the surface path fouls with age: each caller that leans on an observed behavior is one more deposit on it.

## .an illustration (surf school, invented)

`getAllOpenSlots` returns slots, and they happen to come back sorted by start time. the contract never says so. the reservation screen shows "next available" as the first one in the list. the board shed later changes how it keeps slots, and the order shifts. the type is unchanged, the diff looks sound, and the screen is wrong.

the cure shortens the surface path: declare the order, or return the slots as explicitly unordered.

## .the rules that already enforce it

| rule | its part |
|---|---|
| `rule.forbid.multiplicative-composition` | grades the caller: a lean on undeclared order, error text, default, or side effect |
| `rule.forbid.implicit-contracts` | grades the producer: what callers rely on is declared, or removed |
| `rule.forbid.internal-mechanics-in-cross-service-contracts` | mechanics kept off the declared path |
| `define.constraint.kind=guarantee` | exclusions name the surface path a consumer must not use |

## .what the metaphor adds

- **two measurements, both required.** an audit of a contract walks the declared path and the surface path, and reports each
- **shorten the surface path at the source.** an opaque id in place of a readable one, a stated sort or an explicit "unordered", one error class in place of free text: each removes a path a caller could take

## .where it parts

a physical designer adds ridges to make the surface path longer. the contract has no such move: its surface path is made safe by removal, never by length. do not carry "more surface is safer" over.

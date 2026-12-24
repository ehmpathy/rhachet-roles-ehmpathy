# catalog.of=tactic.abstraction.level=frame.verb=use.tactic=composition

a member of `catalog.of=tactic.abstraction._`. level `frame`, verb `use`: frames combine through their suppliables.

the word here means frames. for shapes that compose, see `rule.require.compose-additively` (domain.constraints); the two converge, as shown below.

## .the move

let a suppliable of one frame declare its kind by another frame. any instance of the inner frame then fits the suppliable, and neither frame knows more of the other than that.

```ts
import { createCache } from 'simple-dynamodb-cache';
import { withSimpleCache } from 'with-simple-cache';

const getOneBookCached = withSimpleCache(getOneBook, {
  cache: createCache({ table: config.dynamodb.cache }),
});
```

`withSimpleCache` is a decoration frame. its `cache` suppliable takes an instance of an adapter frame: a cache in dynamodb, on disk, in memory. swap the one line that makes the cache, and the decoration is unchanged.

## .why

- **each frame stays small.** the decoration knows when to read and write a cache; the adapter knows where. neither decides the other's question
- **instances multiply for free.** three decorations and four adapters give twelve pairs, with seven things written
- **a new supplier needs no edit to the outer frame.** a fifth cache is one more adapter instance

## .in our tools

| the outer frame | the suppliable | the inner frame |
|---|---|---|
| `withSimpleCache`, `withSimpleMutex` (decoration) | `cache` | the `simple-*-cache` adapters |
| `simple-async-tasks` (decoration) | `dao`, `queue` | a dao; a queue |
| `sql-dao-generator` (generation) | the objects to read | domain objects (declaration) |
| a route (declaration) | a stone's guard | a route guard (decoration) |

## .the failure it prevents

| failure | what it looks like |
|---|---|
| a frame welded to one supplier | a cache wrapper that works only with dynamodb |
| one frame that fixes what should be a suppliable | a single large frame, forked the first time one of its constraints must vary |
| a suppliable that takes aught | an untyped suppliable, so the outer frame must branch on what it was handed |

## .the test

*could a second instance of the inner frame go in this suppliable, with no edit to the outer frame?* yes → composed. no → the outer frame leans on one instance's internals.

## .the limit

a suppliable is a promise to keep: every supplier written to it is a consumer. open a suppliable for a part that has varied, or will soon, never for each part that could.

## .converges with shapes that compose additively

| | shapes (`rule.require.compose-additively`) | frames (this tactic) |
|---|---|---|
| what meets | a caller and a callee | an outer frame and an inner instance |
| where they meet | the callee's declared promise | the suppliable's declared kind |
| the failure | a caller reads the callee's internals; the cases multiply | the outer frame leans on one instance's internals; the pairs must each be written |

one definition at two levels: parts combine only through what each declares, so cases add and never multiply.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; `.to use a frame`
- `rule.require.compose-additively`, `rule.forbid.multiplicative-composition` (domain.constraints) — the shape peer
- `tactic=instantiation` — the other `use` tactic of a frame
- `tactic=adapter` — the frame most often found in a suppliable
- `define.abstraction.level=_.example=positive.decoration-by-wrapper-with-an-adapter-suppliable` — the case above, in full

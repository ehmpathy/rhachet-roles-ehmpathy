# define.abstraction.level=_.example=positive.decoration-by-wrapper-with-an-adapter-suppliable

a zoom-in of `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration`: decoration by wrapper, with an adapter in its suppliable. a real case: `with-simple-cache`, `with-simple-mutex`, and the `simple-*-cache` packages, from their readmes.

## .the call

```ts
import { createCache } from 'simple-in-memory-cache';
import { withSimpleMutex } from 'with-simple-mutex';

const genProxyPhone = withSimpleMutex(
  async (input: { phone: string }) => doTheWork(input),
  { key: (input) => `proxy-phone.${input.phone}`, cache: createCache() },
);
```

two frames meet here. `withSimpleMutex` is a decoration, delivered by a wrapper. `createCache()` is an adapter.

## .frame one: the wrapper

| attribute · mechanism | `with-simple-cache` | `with-simple-mutex` |
|---|---|---|
| constraints | look in the cache; on a miss, run the logic and keep its output; derive the key from the input | take the lock for the key; run the logic; release; others with that key wait |
| suppliables | the logic (a contract), a cache | the logic (a contract), a key, a cache |
| instances | each cached operation | each locked operation |
| instantiation | by decoration, as a wrapper: an operation in, an operation of the same contract out | the same |
| enforcement | structural, by compilation: the contract in is the contract out | the same |
| registration | none: the author wraps each operation | the same |

the author of `genProxyPhone` wrote the work, and no line of the lock.

## .frame two: the adapter, in the wrapper's suppliable

the `cache` suppliable takes any cache that keeps one contract: a `get` and a `set`, with a condition where the cache supports one.

| instance | where it keeps what it caches |
|---|---|
| `simple-in-memory-cache` | this process |
| `simple-on-disk-cache` | a local disk, or a cloud disk |
| `simple-dynamodb-cache` | a dynamodb table |
| `simple-localstorage-cache` | the browser |

each is an adapter: swap one for another, and neither the wrapper nor the wrapped operation changes.

> "a simple distributed mutex over any conditional-write cache — choose your isolation tier by choice of cache." — the with-simple-mutex readme ✅

> "the isolation scope is inherited from the cache — so the only piece that changes across tiers is the cache you pass in." — the with-simple-mutex readme ✅

the readme lists what that one swap buys:

| the cache supplied | the lock is |
|---|---|
| in-memory | per process |
| on-disk, local | per machine |
| on-disk, cloud | global, across machines |

## .what it teaches

- **a suppliable of one frame can take an instance of another.** the wrapper's `cache` suppliable is supplied an adapter. frames compose through their suppliables (`tactic=composition`)
- **the adapter carries a real decision.** which cache is not a detail: it sets how far the lock reaches. the frame makes that one choice visible, as one argument
- **the second wrapper cost little.** `with-simple-mutex` was built over the cache contract that `with-simple-cache` had already declared, so every cache adapter can keep a lock, with no change to any of them. that is a frame paid back on its next use
- **this is the adapter pattern, with caches for outlets**: one contract, and an adapter for each place we need to reach

✅ = read in the package's readme, on its main branch.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration` · `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` — the two tactics
- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=composition` — one frame's instance as another's suppliable
- `define.abstraction.level=frame._` — the construct of a frame
- `philosophy.frame-driven-architecture` — the frame pays on the next instance

# define.converger.vs=adapter

a crossref of two terms: `define.converger`, and the adapter (the operation that turns one side's shape into another's). this brief declares only how they relate.

## .what

adapter is an axis of its own, orthogonal to converger and to grain: an operation of any grain may adapt, converge, both, or neither. the two answer two questions, and they stack.

| | adapter | converger |
|---|---|---|
| the question | what shape does the other side speak? | how does a declared end become true? |
| it changes | names, types, auth, error shapes | the semantics: a step becomes an end |
| in our repos | `access/sdks`, `access/daos`, the `as*` casts | `domain.operations` |
| alone, it gives | a tidy call that is still a step | naught to call, with no adapter beneath |

## .the walk

| adapter? \ converger? | a converger | not a converger |
|---|---|---|
| **an adapter** | a declastruct `set`: it casts the supplier's shape, and converges on the declared end | `sdkSms.sendMessage`: our shape in, the vendor's call out; still a step |
| **not an adapter** | `genSmsSent`: it speaks only our shapes; the sdk beneath it adapts | `setLessonReserved`: it declares, and composes |

## .how they relate

- **they stack**: the vendor's client, then the adapter (shape), then the converger (semantics). `sdkSms.sendMessage` is an adapter, and still a step; `genSmsSent` is the converger above it
- **an adapter never makes a converger**: `customers.create` wrapped as `sdk.createCustomer` still hands its callers a step
- **a declastruct package is both**: its `asDeclared*` casts are the adapter; its `set` is the converger
- **an anti-corruption layer is an adapter of words**: it turns one context's terms into another's (`rule.require.native-terms-per-bounded-context`). a converger converges effects, not vocabulary

## .sources

none quoted. the adapter pattern, ports and adapters, and the anti-corruption layer are named here from common use; no source was read from its page for this brief.

## .see also

- `define.converger` — the term
- `define.converger.vs=grains` — the grain axis
- `rule.prefer.declastruct` (mechanic) — the package shape that is both

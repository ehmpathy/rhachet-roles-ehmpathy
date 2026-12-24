# define.converger.vs=adapter

a crossref of two terms: `define.converger`, and the adapter (one supplier, put behind a contract it shares with its peers; `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter`, domain.abstractions). this brief declares only how they relate.

an adapter is not a translation. a translation is the cast of one shape into another (`define.contract-translation`, domain.contracts); an adapter uses one inside.

## .what

adapter is an axis of its own, orthogonal to converger and to grain: an operation of any grain may adapt, converge, both, or neither. the two answer two questions, and they stack.

| | adapter | converger |
|---|---|---|
| the question | which supplier is behind this contract? | how does a declared end become true? |
| it changes | names, types, auth, error shapes: the supplier's become ours | the semantics: a step becomes an end |
| in our repos | `access/sdks`, `access/daos`; the `as*` casts inside them are its translations | `domain.operations` |
| alone, it gives | a tidy call that is still a step | naught to call, with no adapter beneath |

## .the walk

| adapter? \ converger? | a converger | not a converger |
|---|---|---|
| **an adapter** | a declastruct `set`: it casts the supplier's shape, and converges on the declared end | `sdkSms.sendMessage`: our shape in, the vendor's call out; still a step |
| **not an adapter** | `genSmsSent`: it speaks only our shapes; the sdk beneath it adapts | `setLessonReserved`: it declares, and composes |

## .how they relate

- **they stack**: the vendor's client, then the adapter (shape), then the converger (semantics). `sdkSms.sendMessage` is an adapter, and still a step; `genSmsSent` is the converger above it
- **an adapter never makes a converger**: `customers.create` wrapped as `sdk.createCustomer` still hands its callers a step
- **a declastruct package is both**: its `get` and `set` over one supplier are the adapter, with its `asDeclared*` casts as the translation inside; its `set` is also the converger
- **an anti-corruption layer is a translation of words**: at an external boundary, it turns the far side's terms into ours (`define.contract-translation`, domain.contracts). it is no adapter, and a converger converges effects, not vocabulary

## .sources

none quoted. the adapter pattern, ports and adapters, and the anti-corruption layer are named here from common use; no source was read from its page for this brief.

## .see also

- `define.converger` — the term
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` (domain.abstractions) — the adapter, defined
- `define.contract-translation` (domain.contracts/translation) — the cast an adapter uses inside
- `define.converger.vs=grains` — the grain axis
- `rule.prefer.declastruct` (mechanic) — the package shape that is both

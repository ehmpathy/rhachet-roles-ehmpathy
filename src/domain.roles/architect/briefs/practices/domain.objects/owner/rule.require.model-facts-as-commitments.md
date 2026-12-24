# rule.require.model-facts-as-commitments

## .what

before you set an owner, an invariant, a cardinality, or a mutability rule on a fact, name the
**commitment** it records: what was promised, by whom, to whom. the commitment decides all four.
a fact that records no commitment to another party is mechanism: it stays inside the domain that
runs it, and crosses no contract.

## .the test

> "what did we promise, and to whom?"

| answer | then |
|---|---|
| a promise to a customer or a partner | a fact; its owner is the party that makes the promise; it is as mutable as the promise is |
| a promise between our own domains | a contract fact; owned by the domain that answers for it |
| no promise to anyone | mechanism; internal to whoever computes it; never a cross-service contract, never a second home |
| only "it makes a lookup unique", "it saves a hop", "it keeps the two in sync" | an invented constraint; remove it and state the real commitment |

## .why

a worked example (the `svc-*` names are illustrative; the shape is the lesson): six best guesses
corrected in one exchange. each was resolved toward what made
the blueprint tidy, not toward what the business committed to:

| best guess | correction | the commitment it missed |
|---|---|---|
| the posted rental price and the computed one "can't drift" | they drift by design; the price stamped on the rental is immutable because it was promised to the surfer | the price promised to the surfer |
| "one live lease per (surfer, board kind)", to make a draw's lookup unique | many leases; Σ live leases ≤ credit available | we never reserve more than the surfer paid |
| rental participation gets a writer in svc-surfers, to save a hop | internal to svc-rentals | to the surfer, only "in the rental program or not" |
| "svc-lessons' copied model" goes | the model was never a copy; svc-lessons promises a price per lesson, not a model | the price per lesson |
| fulcrum rows labeled "no-lease draw", "forecast tiers" | "what?" | a row for the wisher states the commitment at stake, in plain words |
| rentals sets each lesson's price in svc-lessons, to avoid a dep cycle | svc-lessons asks rentals when the lesson opens: a consumer asks the source of truth for a fact when it needs it | rentals answers for the price; the guess also broke `catalog.of=contract-boundary.kind=control`, already ruled |

a best guess is checked against the house's ruled laws before it is offered. a guess that an
extant law already decides is not a fulcrum; it is a miss.

mutability, cardinality, and ownership each fell out of the commitment once it was named. each
wrong guess put a mechanism's convenience in the commitment's place.

## .enforcement

- an invariant, cardinality, or mutability rule justified only by a mechanism (lookup, sync, hop
  count) = **blocker**
- a cross-service fact that records no commitment to another party = **blocker**
- an owner chosen by the fact's subject (it is about the surfer, so the surfer service owns it) rather
  than by who makes the commitment = **blocker**
- a fulcrum row for the wisher that names a mechanism and not the commitment at stake = **nitpick**

## .see also

- `define.deriver-and-officiator` — the estimate vs the promise
- `catalog.of=contract-boundary.kind=control` — how to treat an owner's outage; this rule decides who the owner is
- `rule.forbid.internal-mechanics-in-cross-service-contracts`
- `rule.require.hermetic-subdomains` — this rule decides who owns a fact; that one, whether anyone else may see it
- `rule.always.ask-whether-before-who` — ask whether before you ask who
- `def.domain-discovery` (architect) — ground terms in the territory, never the map

---

written by human + beaver 🦫
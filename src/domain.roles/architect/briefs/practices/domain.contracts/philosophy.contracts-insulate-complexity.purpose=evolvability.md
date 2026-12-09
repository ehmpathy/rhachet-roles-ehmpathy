# philosophy.contracts-insulate-complexity.purpose=evolvability

## .the stance

a contract exists to keep the producer free to change. every concept that crosses becomes a promise the producer must keep, for as long as one consumer leans on it. insulate, so the list of promises stays short and the rest stays free.

## .why

- what crosses, ossifies. a field a consumer reads cannot be renamed, retyped, or removed without that consumer's release. the producer's internals are now fixed by someone else's schedule
- backward compatibility is a debt with no end date. each exposed concept adds to it; a concept kept inside adds zero
- with enough consumers, every observable behavior is depended on by someone (hyrum's law). so even what was never promised ossifies, unless it cannot be observed
- the freedom to rewrite is worth more than any one feature: all outside the promise is the implementer's free choice (`philosophy.constraints-shrink-the-space`)

## .the test

*if this crossed today, what could we no longer change next year without a migration?* that list is the price of the exposure.

## .what it asks of a contract

- expose the fact, never the representation: a ref in place of an internal id, an enum of domain statuses in place of a storage status
- promise on purpose. list what is guaranteed and what is excluded; leave no behavior to be discovered
- add late. an exposure for a consumer who is not here yet is a cost with no payer
- keep one way to do each task. two ways are two promises

## .the rules that enforce it

`define.invariant.contract.surface-implies-proof` · `rule.forbid.unproven-contract-surface` · `rule.forbid.consumer-shaped-contracts` · `rule.forbid.derived-views-across-durable-boundaries` · `define.constraint.kind=guarantee` (exclusions) · `rule.forbid.implicit-contracts`

## .its bound

a contract that promises too little is rewritten around. the aim is a short list of promises that are each kept without exception, never an empty list.

## .see also

- `philosophy.contracts-insulate-complexity` — the catalog of the three purposes
- `philosophy.contracts-insulate-complexity.lesson=leakage` — why an unpromised behavior still ossifies

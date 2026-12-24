# rule.forbid.internal-mechanics-in-cross-service-contracts

## .what

never shape a cross-service contract by how the producer computes its answer. the contract exposes a domain answer; the mechanics that produce it stay inside the producer.

a **leak** = a request or response that names the producer's pipeline steps, its storage layout, its sync cursor, its retry counts. if the consumer must know how the producer works to use the response, the contract leaks.

this is the **out-leak**. its twin, the in-leak, is `rule.forbid.consumer-shaped-contracts`.

## .why

- **the consumer inherits the producer's internals.** to use "buoy gap hours", an invoice service must know what a buoy is, what a gap means for a swell height, and how gaps bear on finality: logic that belongs to the producer
- **the internals lose their freedom to change.** a producer that replaces its feed, changes its sync cadence, or adds a second source breaks every consumer
- **the logic is duplicated.** each consumer derives "is the height final?" from the raw mechanics, and each derives it a little differently
- **the domain question goes unnamed.** the fact the consumer needed never gets a name or an owner

## .the test

for each field in a cross-service contract: *would a domain expert on the consumer's side ask for this, in these words?*

| field | verdict |
|---|---|
| a domain fact the consumer needs: the swell height for a day, whether it can still change, the price per lesson | sound |
| a fact about how the producer computes it: buoy gap hours, a sync cursor, a partition list, a retry count | a leak. replace it with the domain answer it serves |

a second test: *could the producer swap its whole mechanism, a new feed or a new vendor, with no change to this contract?* no → the contract leaks.

## .the cure

1. ask what decision the consumer makes with the response
2. name the domain fact that decision needs
3. expose that fact; compute it inside the producer, from its mechanics
4. where the consumer must know that an answer is incomplete, expose the producer's own conclusion as a named status, never the mechanism's raw signal and never a boolean

step 4 is sound under `rule.forbid.derived-views-across-durable-boundaries`, `.scope`: the producer owns the rule that computes the conclusion, so the conclusion is its root fact.

## .examples

- `rule.forbid.internal-mechanics-in-cross-service-contracts.example=negative.buoy-gap-hours-offered-to-a-peer.md`
- `rule.forbid.internal-mechanics-in-cross-service-contracts.example=positive.the-swell-for-a-day-as-a-domain-answer.md`

## .enforcement

- a cross-service contract field that names a producer-internal mechanism = **blocker**
- a consumer that derives a domain fact from a producer's raw mechanics = **blocker**

## .see also

- `rule.forbid.consumer-shaped-contracts` — the in-leak
- `rule.forbid.derived-views-across-durable-boundaries` — when an owner's conclusion crosses, and in what form
- `rule.require.bounded-contexts` (mechanic) — contexts expose contracts, not internals
- `rule.forbid.root-facts-hidden-in-derived-views` (domain.objects/shape) — the internal twin: views derive, they do not own
- `rule.forbid.leaky-abstractions` (domain.abstractions) — a caller that must know an undeclared behavior; this rule also bans a declared field shaped by mechanics
- `rule.require.narrow-contracts` (domain.abstractions) — no raw vendor payload or storage record in a contract

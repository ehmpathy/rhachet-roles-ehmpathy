# tldr

## severity: blocker

a cross-service contract exposes a domain answer, never the producer's internal mechanics.

if the consumer must know how the producer works to use the response, the contract leaks.

---
---
---

# deets

## .what

a **leak** = a contract whose request or response is shaped by how the producer computes the
answer: its pipeline stages, its storage layout, its sync state, its retry counts.

the rule: expose the question the consumer actually asks, answered in the domain's words. the
mechanics that produce the answer stay inside the producer.

## .why

- **the consumer inherits the producer's internals.** to use "buoy gap hours", an invoice service must
  know what a buoy is, what a gap means for a swell height, and how gaps relate to finality — logic
  that belongs to the producer
- **the internals lose their freedom to change.** a producer that replaces its feed, changes its sync
  cadence, or adds a second source now breaks every consumer
- **the logic gets duplicated.** each consumer re-derives "is the height final?" from the raw
  mechanics, and each derives it a little differently
- **the domain question goes unnamed.** the real fact the consumer needed never gets a name or an
  owner

## .the test

for each field in a cross-service contract, ask: **"would a domain expert on the consumer's side
ask for this, in these words?"**

| field | verdict |
|---|---|
| a domain fact the consumer needs (the swell height for a day, whether it is final, the price per lesson) | ✅ |
| a fact about how the producer computes it (buoy gap hours, sync cursor, partition list, retry count) | ❌ a leak — replace with the domain answer it serves |

a second test: **could the producer swap its whole mechanism (a new feed, a new vendor) without a
change to this contract?** no → the contract leaks.

## .how

1. ask what decision the consumer makes with the response
2. name the domain fact that decision needs
3. expose that fact; compute it inside the producer from its mechanics
4. if the consumer needs to know an answer is incomplete, expose that as a domain fact
   (`asOf`, a walked status), never as the mechanism's raw signal, and never as a boolean flag
   (`rule.forbid.boolean-flags-on-durable-boundaries`)

## .examples

### 👎 bad — the invoice service reads the feed's internals

```
svc-wavereports exposes getAllBuoyGapHours({ station, range }) → IsoTimeStamp[]
svc-lessons: isBillDelayedByBuoyGap(gapHours, cutoffTime)   ← knows what a gap means
```

### 👍 good — the invoice service asks the domain question

```
svc-wavereports exposes getOneSwellForDay({ station, day })
  → { height: number, asOf: IsoTimeStamp, + the fact that tells whether the height can still change }
svc-lessons: delay the final bill until that fact says the height is settled
(the completeness fact's dimension is unwalked — never a boolean, never a key named after its own value)
```

the buoy feed, its gaps, and how they map to finality stay inside svc-wavereports. a second swell
source later answers the same question its own way.

## .enforcement

- a cross-service contract field that names a producer-internal mechanism = **blocker**
- a consumer that re-derives a domain fact from a producer's raw mechanics = **blocker**

## .see also

- `rule.require.fact-home-matches-fact-scope` — who owns a fact; this rule: what it may expose
- `rule.require.bounded-contexts` (mechanic) — contexts expose contracts, not internals
- `rule.forbid.root-facts-hidden-in-derived-views` — the internal twin: views derive, they do not own
- `rule.forbid.leaky-abstractions` (domain.abstractions, upstream architect): a caller that must know an undeclared behavior; this rule also bans a declared field shaped by mechanics
- `rule.require.narrow-contracts` (domain.abstractions, upstream architect): no raw vendor payload or storage row in a contract

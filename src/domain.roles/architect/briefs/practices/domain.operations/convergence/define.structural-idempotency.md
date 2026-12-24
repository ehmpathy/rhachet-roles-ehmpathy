# define.structural-idempotency

## .the objective

> **structural idempotency, via declarative convergence.**

every domain operation is idempotent by its shape: no path through it can stack an effect on a re-run. the means is declarative convergence — each operation names the end it drives to, and a re-run finds that end already reached.

## .what

idempotency sits on the enforcement ladder like any invariant (`define.constraint.grain=enforcement`). the invariant: **a re-run of a domain operation adds no effect.**

| kind | how the operation is idempotent | rung |
|---|---|---|
| **structural** | its shape leaves no path to a stacked effect: the input names an end, not a delta; the write keys on natural identity; storage compares the version at the write | compilation, abstraction |
| **operational** | a router sends the second apply around the work: a dedupe table, an "already ran" flag, an idempotency key checked in code, a check-then-write | runtime |

structural idempotency covers every caller, retry, replay, and reorder at once. operational idempotency covers only the paths that pass its check, and the next path skips it (`rule.forbid.scattered-invariant-guards`).

## .the rungs, for idempotency

| rung | what it looks like here |
|---|---|
| compilation | the input type admits only an end (`{ status }`, `{ count }`), never a delta (`{ by }`) |
| abstraction | a natural-key upsert; a write conditioned on a version (optimistic lock, `If-Match`); a unique constraint; a derived total over keyed records |
| devtime | a test that replays and reorders the declaration — proof of the structure, not a substitute for it |
| runtime | an "already ran" check in code that skips the repeat — operational, a router; never where a structural rung would serve. a guard on top of a structural rung differs: an alarm that fails loud when an accident slips past (`rule.forbid.operational-idempotency`) |
| monitor | a sweep that finds and removes duplicates after the fact — the last resort |

## .the bound

an act on the world outside our storage — a card charge, a sent sms — lands in the vendor's storage, not ours. carry one identity across the boundary, and each side keeps it by its own unique key:

1. declare the record of the act first, keyed on its natural identity — structural on our side
2. pass the vendor that record's key as its idempotency key — structural on its side, by the vendor's own contract ([stripe, idempotent requests](https://docs.stripe.com/api/idempotent_requests): a retry with the same key "can safely repeat the request")
3. never branch on "is the record new?": a crash between the record and the act makes the retry skip, and the act never fires. branch only on the act's recorded outcome

where the vendor offers no key, or its key expires (the typical path), our own storage keeps the identity: the record is unique on our key and carries a nullable ref to the vendor's side. one converger findserts the record, returns when the ref is set, else takes the step and records the ref (`catalog.of=tactic.converger._`). that is structural idempotency via a unique key and a ref; its router reads the recorded outcome, never whether this call made the record.

a declastruct interface does this once per remote resource (`rule.prefer.declastruct`, mechanic): get by unique key, set by findsert or upsert, a key derived from the declared shape. every infra resource and every sdk wrapped this way (`declastruct-aws`, `declastruct-github`, `declastruct-cloudflare`, `declastruct-stripe-sdk`) hands its callers structural idempotency.

## .the converger

no system is declarative all the way down: at some layer a declared end becomes a step (`create`, `update`, a vendor call). the objective places that layer, and does not pretend it away (`define.converger`):

- **nearest the leaves** — one converger per remote act takes the step: it compares the declared end with what is, by a unique key. every layer above stays declarative (`philosophy.convergers-sit-nearest-the-leaves`)
- **immediate** — the converger reads the extant record, computes the step, and applies it in one call; a step computed earlier and applied later is stale by construction (`rule.forbid.imperative-escalations`)

## .why it is the objective

- **it defines correct once** — a re-run is benign by construction, so no caller re-decides whether a retry is safe
- **it shrinks the space** — duplicate delivery, retry after a timeout, replay after a crash, reorder, and concurrent calls collapse into one case: a re-run, which converges (`philosophy.constraints-shrink-the-space`)
- **it composes** — structurally idempotent operations are the atoms the garden recomposes (`philosophy.domain-as-a-garden`)
- **it checks for staleness** — a declaration carries its version, so a superseded one is detected and skipped, which no check on a delta can do

## .see also

- `rule.require.structural-idempotency` · `rule.forbid.operational-idempotency` — the pair that enforces this objective
- `define.converger` · `catalog.of=tactic.converger._` — the operation that takes the step, and its tactics
- `define.operational.guard-vs-router` — a guard prevents an accident; a router is logistical control
- `define.structural-idempotency.demo.surf-school` — worked examples, in a lesson scheduler
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` — the means, with precedent
- `rule.require.declarative-convergence` · `rule.forbid.imperative-escalations` — the shape of the means
- `rule.require.idempotent-operations` — the contract; this brief names the rung that must keep it
- `define.constraint.grain=enforcement` (domain.constraints) — the ladder
- `rule.prefer.declastruct` (mechanic) — structural idempotency for a remote resource

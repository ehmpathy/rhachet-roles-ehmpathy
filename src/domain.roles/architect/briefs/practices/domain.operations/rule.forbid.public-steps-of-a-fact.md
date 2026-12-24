# tldr

## severity: blocker

if every caller of op A passes A's output straight into op B, A is a step of a fact, not a fact.
merge it in: make it a private pure step inside the op that owns the fact, and expose the fact the
callers want.

the ban covers a step with no domain name. a domain-named pure transformer (`as*`, `is*`, a
`get*` compute) is vocabulary, not a step: it stays public, even when its callers each pipe it on.

---
---
---

# deets

## .the test

for each public op, list its callers and what each does with its output.

- every caller pipes it into one other op → a step. merge it in
- a caller reads it for itself (renders it, persists it, judges it) → a fact. keep it
- it is a pure transformer whose name says a domain fact (`asStripeCustomer`, `isEligibleForDiscount`) → vocabulary. keep it

## .why

- a public step makes every caller re-run the chain by hand, so the callers can drift apart
- a step has no domain name, so its public name reads random ("why do we need this range?")
- the fact the callers want then has no op at all

## .the bound — named transformers stay

a transformer is a leaf of the operation grammar (`define.domain-operation-grains`). an
orchestrator calls it by name so a reader never decodes the logic inline (mechanic
`rule.require.named-transformers`). to hide it inside one op would force the next op that needs the
same fact to copy it, or to reach into a peer's private step. `rule.prefer.wet-over-dry` applies:
extract for the name, not for reuse.

the test that separates them: does the name say a domain fact a reader can use alone? `asIsoDate`
yes; `getOneCostPerLessonSampleRange` no — the range means naught outside the cost measure.

## .the demo

`getOneCostPerLessonSampleRange` returned a bare date range. its three callers each passed it
straight into the cost-per-lesson measure. none wanted the range; all wanted the expected cost per
lesson. the merge: `getOneCostPerLessonExpected({ of, at })` → `{ costPerLesson, spend, lessons,
over } | null`, the day pick private inside it. `over` stays as evidence for logs and alarms.

## .enforcement

- a public op with no domain-named output whose every caller pipes it into one other op = **blocker**
- a domain-named pure transformer flagged by the lint = false positive; keep it
- tool: `rhx domain.operations.lint` (pipe-through)

## .see also

- `define.domain-operation-grains` — transformer · communicator · orchestrator
- `rule.require.named-transformers` (mechanic) — why a transformer earns a public name
- `rule.prefer.wet-over-dry` (mechanic) — extract for the name, not for reuse
- `rule.require.symmetric-qualifier-sets` · `rule.require.one-home-per-computation`

---

written by human + beaver 🦫

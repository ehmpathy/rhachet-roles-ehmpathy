# tldr

## severity: blocker

if every caller of op A passes A's output straight into op B, A is a step of a fact, not a fact.
fold it in: make it a private pure step inside the op that owns the fact, and expose the fact the
callers want.

---
---
---

# deets

## .the test

for each public op, list its callers and what each does with its output.

- every caller pipes it into one other op → a step. fold it
- a caller reads it for itself (renders it, stores it, judges it) → a fact. keep it

## .why

- a public step makes every caller re-run the chain by hand, so the callers can drift apart
- a step has no domain name, so its public name reads random ("why do we need this range?")
- the fact the callers want then has no op at all

## .the demo

`getOneCostPerLessonSampleRange` returned a bare date range. its three callers each passed it
straight into the cost-per-lesson measure. none wanted the range; all wanted the expected cost per
lesson. the fold: `getOneCostPerLessonExpected({ of, at })` → `{ costPerLesson, spend, lessons,
over } | null`, the day pick private inside it. `over` stays as evidence for logs and alarms.

## .enforcement

- a public op whose every caller pipes it into one other op = **blocker**
- tool: `rhx domain.operations.lint` (pipe-through)

## .see also

- `rule.require.symmetric-qualifier-sets` · `rule.require.facts-table-in-blueprints`
- upstream: `ehmpathy/rhachet-roles-ehmpathy#1238` (architect, layer 3)

---

written by human + beaver 🦫

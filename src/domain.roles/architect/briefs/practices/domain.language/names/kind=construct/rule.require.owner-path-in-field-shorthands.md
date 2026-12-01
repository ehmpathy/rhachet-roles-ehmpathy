# tldr

## severity: blocker

a shorthand for a field another service owns keeps the owner's declared path. the lead's cost
lives at `lead.cost` (`JobLeadCost`), so its two prices read `lead.cost.expected` and
`lead.cost.detected`, never `lead.expected`. a shorthand may shorten the leaf; it never drops a
segment of the path.

---
---
---

# deets

## .the test

read the owner's object graph at the source (repo + path). write the shorthand. does each segment
of the owner's path appear in it, in order? a segment absent → the shorthand invents a shape the
owner never declared.

## .why

- a reader maps the shorthand back to code by its path. a dropped segment sends them to a field
  that does not exist (`lead.expected` has no home on the lead)
- the dropped segment often carries the sense: `cost` says which side of the deal the figure sits
  on (the buyer's cost, the seller's gain; `sys101.distilisys.grammar`, ecologist)
- a glossary row that maps the shorthand to the real field does not cure it: the row is read once,
  the shorthand everywhere

## .the measured case

gads route, 2026-11-16: the yield wrote `lead.expected` and `lead.detected` ~120 times for
`JobLeadCost.predictedPrice` and `.realizedPrice`, which svc-jobs reads as `lead.cost.predictedPrice`
(`ahbode/svc-jobs` `src/contract/commands/getLeadsByProvider.ts:86`). every reviewer saw the
glossary row cite `JobLeadCost` and passed it. the wisher: "shouldnt this be lead.cost.{expected,
detected}? … we already have that declaration extant … and we already have formalized the pair
gain/cost via distilisys".

## .enforcement

- a shorthand that drops a segment of the owner's declared path = **blocker**
- a shorthand with no owner path cited where it is first defined = **nitpick**

## .see also

- `rule.require.terms-from-the-territory` — read the code first
- `rule.forbid.questions-the-territory-answers` (mechanic) — the owner's path is in the code; read it

---

written by human + beaver 🦫

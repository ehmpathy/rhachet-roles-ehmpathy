# tldr

## severity: blocker

a computation (a measure, a formula, a pick) lives in exactly one op. a second op that re-runs it
inline = a double home: give it one home, and have both ops call it.

---
---
---

# deets

## .what

`rule.require.one-writer-per-fact` gives a stored fact one writer. this gives a derived value one
home. the two together: every fact, stored or derived, has one place it comes from.

## .the test

for each chain in the blueprint ("A → B → C"), find any sub-chain that appears inline in a second
op. found → one home is owed.

## .why

- two homes drift: a fix in one leaves the other wrong, and two readers disagree on one number
- the duplicate is invisible op by op; it shows only across ops

## .the demo

the cost-per-lesson measure (spend ÷ billable lessons over given days) ran in
`getOneDetectedCostPerLesson` and again inline in `getOneLessonPriceDetected`, which picked its own
days and measured them itself. the fix: one measure, `getOneCostPerLesson({ of, over })`; the two
cost-per-lesson twins call it; the two lesson prices compose a cost per lesson + the commission.

## .not a clash with wet-over-dry

`rule.prefer.wet-over-dry` waits for a third copy of duplicate **text** before it abstracts. a
computation is duplicate **knowledge** — one business rule in two places — and that same rule says
to collapse it at once (its `.knowledge, not text` clause). so the second home is a defect on sight,
not a candidate that waits for a third.

## .enforcement

- one computation inline in two ops = **blocker**
- one fact in two entries of the facts table = **blocker**
- tool: `rhx domain.operations.lint` (double home) sees the facts table only. an inline re-run in an
  op body is a brain reviewer's catch

## .see also

- `rule.require.one-writer-per-fact` — the stored-fact twin
- `rule.prefer.wet-over-dry` (mechanic) — its `.knowledge, not text` clause
- `catalog.of=decomposition-rules` — layer 4

---

written by human + beaver 🦫

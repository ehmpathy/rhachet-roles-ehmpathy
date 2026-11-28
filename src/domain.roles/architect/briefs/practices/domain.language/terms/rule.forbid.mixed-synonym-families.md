# tldr

## severity: blocker

one sense, one word. a value assumed before the outcome is `expected`; a value observed after is
`detected`. every other word for either sense is forbidden, in every name, attribute, argument,
and prose line, the backbone's extant names included.

the check is mechanical: a forbidden family member in a name = blocker at write, no judgment.

---
---
---

# deets

## .what

the family table. the canonical word wins; every other member is forbidden everywhere.

| family (sense) | canonical | forbidden |
|---|---|---|
| assumed: the value set before the outcome | `expected` | predicted, estimate, estimated, projected, forecast, anticipated, wanted, target, intended |
| observed: the value known after | `detected` | realized, actual, measured, observed, found, current |

## .scope — house grammar only

the families are sense words, house grammar shared by every bounded context. domain nouns are
never forced into one word across contexts: each context keeps its native noun
(`rule.require.native-terms-per-bounded-context`).

## .why

- a synonym is invisible to a search by word. two words for one sense read as two concepts, and
  the next author adds a third
- a judgment rule (`rule.forbid.term.addition.synonym`) bites at review, after the names spread.
  a family table bites at the second write
- one pair everywhere means a reader never asks whether `predicted` and `expected` differ. they
  do not, so only one exists

## .the test

does a name, attribute, argument, or prose line contain a forbidden family member? yes → replace it
with the canonical word. a difference in where the value came from is a `basis` attribute
(`basis: 'expected' | 'detected'`), never a second word.

## .scope

- every new name: blocker
- an extant name in prod (a column, a contract field): rename debt. seed its rename to the repo
  that owns it; cite it as code until the rename lands. never coin a new name off it
- verbatim quotes and third-party apis (a vendor's `forecast` field): exempt; cast to the
  canonical word at the boundary

## .examples

### 👎 bad

```
LessonPriceEstimate        beside   LessonPricePredicted
getOneSwellForecast(...)
lesson.cost.realizedPrice
```

### 👍 good

```
LessonPriceExpected
getOneSwellExpected(...)
lesson.cost.detectedPrice
lessonPrice: { price, basis: 'expected' | 'detected' }
```

## .enforcement

- a forbidden family member in a new name, attribute, or argument = **blocker**
- an extant prod name with a forbidden member, no rename seeded = **nitpick**
- two values that differ only by source, named as two words rather than one word + a basis =
  **blocker**

## .the table grows

a synonym found at review (`rule.forbid.term.addition.synonym`) joins this table in the same
round, so it bites at write next time. the table is data: it seeds the forbidden words of the
repo glossary that `glossary.check` and the write hook read.

## .citations

> "ok, what is the difference between estimate and predicted? what the fuck lol"
> "those are fundamentally the same, no?"
> "we should also add another rule that bites faster"
> "we should just always use this. eliminate synonyms; assumed vs observed (house pair) expected / detected"

source: the wisher, 2026-10-22, gads route (F41)

## .see also

- `rule.prefer.expected-detected` (architect): the house pair, here made the only pair
- `rule.forbid.term.addition.synonym`: the review-time half, for synonyms no table knows yet
- `rule.require.ubiqlang` (mechanic): one canonical word per concept

---

written by human + beaver 🦫
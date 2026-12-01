# tldr

## severity: blocker

every term you choose (a rename, a best guess, a replacement for a defect) carries three things
before it is offered: the context that owns it, a repo + path + line cite of its native use, and
a pass through the full name battery. a replacement term is a term proposal, the same as any
new name. where the backbone already has a type for the value, the name derives from the type.

---
---
---

# deets

## .the row shape

| was | is | context | the word's home (cite) | battery |
|---|---|---|---|---|
| `getOneSpendForecast` | `getOneSpendExpected({ of: { advertiser }, over: { range } })` | svc-ads-online-search | `Advertiser`: the repo's `Advertiser` dobj (repo + path + line); `over: UniDateRange`: `calcDeploymentProductivity.ts:57` | pass |

a row with no cite is not a choice; it is taste.

## .search inward, never outward

choose from the backbone inward: what does the owner context already call this? only then write
the name. a choice made from the document outward ("which word reads best here?") imports the
author's taste and fails the domain expert's test.

## .derive from the type

when the value has a backbone type, the name follows the type:
- `UniDateRange` → `range`, keyed `over` (not `window`, `period`, `span`)
- `IsoPriceWords` → `price` (not `amount`, `cost` where the concept is a price)

## .why

measured, gads route 2026-10-22: two best guesses diverged from the wisher.
- `pro` for every context: no cite showed it native to any context (svc-protools says `provider`,
  `ProtoolsNearbyLeadsSubscription.providerUuid`), so the guess overrode `Advertiser` in
  svc-ads-online-search
- `window` for a time span: no cite would have shown it lives only in cli flags
  (`--window-size`), while the domain code takes `over: UniDateRange`

an earlier table in the same route (F39) carried a "the word's home" column, and its choices
stood. the calls table dropped the column, and both divergences followed.

## .enforcement

- a chosen term with no context and no cite = **blocker**
- a replacement term not run through the battery = **blocker**
- a synonym chosen over the backbone's type-derived name = **blocker**

## .citations

> "reflect on why we disagreed with your best guesses heree deeply, and refine the rules to ensure we dont have these divergences again in the future?"
> "what do the extant domain terms use?"

source: the wisher, 2026-10-22, gads route (F42)

## .see also

- `rule.forbid.ungrounded-words-in-names`
- `rule.require.native-terms-per-bounded-context`
- `rule.always.audit-every-name-on-the-first-name-defect`

---

written by human + beaver 🦫
# tldr

## severity: blocker

a name that will not come clear, or a second rename of one op, halts the rename. draw the op's
callers, its inputs, and what each caller does with its output first. when a human asks "why do
we need X?", answer with that graph, never with a new name.

---
---
---

# deets

## .the test

before the second rename of one name, or any rename after a human asks "why":

1. list the op's callers, and what each does with its output
2. all pipe it into one other op? → fold it (`rule.forbid.public-steps-of-a-fact`)
3. one member of a qualifier set with no twin of its shape? → a concept is absent or misdrawn
   (`rule.require.symmetric-qualifier-sets`)
4. only then rename, if it still stands

## .why

- a rename is cheap and reads as progress, so it is the default reply to a name concern
- the struggle to name an op is the signal that the op is misdrawn
- word rules make a rename pass, so the misdrawn op survives with a better word

## .the incident — 2026-11-01, gads route

the range op was renamed `getOneLeadPriceRange` → `getOneLeadPriceExpectedRange` →
`getOneCostPerLeadSampleRange`, each for clarity. the commander: "why do we need this? the name is
not clear enough. what is the purpose of this random date range." the answer was a fold, not a
fourth name: the range was a private step of the expected cost per lead.

## .enforcement

- a second rename of one op with no caller graph on record = **blocker**
- a human "why do we need X" answered with a rename alone = **blocker**

## .see also

- `rule.always.audit-every-name-on-the-first-name-defect` — check the shape before the table
- upstream: `ehmpathy/rhachet-roles-bhrain#750` (driver) · `ehmpathy/rhachet-roles-ehmpathy#1238`
  (architect, layer 6)

---

written by human + beaver 🦫

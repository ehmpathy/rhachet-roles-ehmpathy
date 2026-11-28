# tldr

## severity: blocker

on the first defect in a domain name, stop. audit every domain name in the artifact, decide the
full set, then rename once.

a defect in one name is evidence the method that chose it was flawed, so its siblings likely share
the flaw. a reactive rename per complaint stacks new names onto names that should have been deleted.

the audit starts with the shape, then the words: each name against its qualifier set and its
callers (`rule.require.grade-names-against-their-set-and-callers`, `rhx domain.operations.lint`). a name that
names a misdrawn op is folded or redrawn, never renamed (`rule.always.check-the-shape-before-a-second-rename`).

---
---
---

# deets

## .what

the trigger: a reviewer, a wisher, or your own read flags one domain name as wrong — ambiguous,
underqualified, invented, or in collision with a neighbor.

the act:

1. **stop** — no rename yet
2. **list** every domain object, table, dao, op, and term the artifact declares
3. **run the full battery on all of them**:
   - `rule.require.names-qualified-to-the-ecosystem` — qualified to the ecosystem?
   - `rule.forbid.mechanism-shaped-domain-objects` — a fact the domain has, or a flag?
   - `rule.require.term-collision-check` — in collision with a neighbor?
   - `rule.require.cardinality-before-name` — one per what?
   - `rule.forbid.root-facts-hidden-in-derived-views` — a root fact inside a view?
   - `rule.prefer.versioned-entity-over-change-event` — an event that only restates a version?
   - `rule.forbid.ungrounded-words-in-names` — every word found in the backbone, or declared?
   - `rule.forbid.relational-nouns-in-names` — a noun that needs "of whom?"
   - `rule.forbid.unverified-facts-in-names` — a state qualifier no field stores?
   - `rule.forbid.names-that-misname-the-output` — a head noun ≠ the output?
   - `rule.forbid.empty-qualifiers-in-names` — a qualifier that fails the delete test?
   - `rule.forbid.chained-connectives-in-names` — two lookups in one name?
   - `rule.require.purpose-named-inputs` — inputs with no role key, or plural twins?
   - `rule.forbid.chained-connectives-in-names` — a `For<Purpose>` in a name, or a `for:` key?
   - `rule.forbid.term=row` — `row` where a domain object has a name?
   - `rule.forbid.mixed-synonym-families` — a forbidden member of the expected / detected families?
   - `rule.forbid.term.addition.synonym` — two names with one concept line, within one context?
   - `rule.require.native-terms-per-bounded-context` — each noun native to the context that owns the name?
   - `rule.forbid.pidgin-terms` — a noun from another context, or a fused or bridge word?
   - `rule.forbid.overloaded-terms` — a word with many live senses?
   - `rule.require.term-choice-cites-its-home` — each chosen word carries its context + a cite + a battery pass?
4. **decide the whole set** — renames, merges, deletions — as one table. each new name owes a
   concept line (type, subject, moment): a rename is a term proposal, never a mechanical swap
5. **apply once**, then read the artifact end to end for leftovers

## .why

- **names share a method.** the flaw that produced one bad name produced its siblings
- **reactive renames compound.** a rename applied to a name that should have been deleted yields a
  monstrosity: `ProtoolsLeadgenPaymentRailExitFromPrepaid` = a namespace fix stacked on a rail term
  stacked on an exit object, all three wrong
- **the reviewer's patience is the scarce resource.** each round of one-off fixes reveals the next
  defect to them, one at a time, at their cost
- **deletions only show up in a whole-set view.** a local rename never asks "should this exist?"

## .the test

after a name defect is flagged: **did you list every name before you renamed one?** no → you
renamed reactively.

## .examples

### 👎 bad — one rename per complaint

```
round 1: "ads is underqualified"        → AdsCredit… → ProtoolsLeadgenCredit…
round 2: "ProAdsRail is ambiguous"      → ProtoolsLeadgenPaymentRail
round 3: "propaidExit is ambiguous"     → ProtoolsLeadgenPaymentRailExitFromPropaid
round 4: "why track exit at all?"       → the objects should never have existed
```

### 👍 good — one audit, one rename

```
complaint 1 → stop → list 8 objects → run the battery →
  2 deleted (exits: mechanism-shaped)
  1 replaced (rail → ProtoolsLeadgenPaymentTerms: cardinality + collision)
  5 namespaced (ProtoolsLeadgen…, + GoogleAds where channel-specific)
→ one rename pass → one read-through
```

## .apply in the round that finds it — never park the table

a name in a blueprint is a contract every lane wish and every kit copies. the audit's table is
applied in the round that writes it, then each wish and kit cut from the blueprint is re-cut. a
table parked for later is a deferral, and it ships under the human's approval unless it is
itemized where the human reads it (`rule.always.itemize-the-fulcrums-you-best-guess`, driver).

only taste goes to a human: two names a rule cannot choose between, or two verdicts that disagree.
each goes up as one line with its options and a lean. a row a rule settles is applied, never asked.

measured 2026-11-01, gads route: a ~400-row rename table (F44) was parked "until ruled". at the
approval gate the commander found three name defects by hand (`startCreditPurchase`,
`AutoReload`, a bare `getOneLeadPrice`); two sat in the parked table, and every row but two was
settled by a rule or a prior verdict.

## .enforcement

- a rename applied after a name defect, with no full-artifact name audit first = **blocker**
- an audit table parked past the round that wrote it, with rows a rule settles = **blocker**
- a row a rule settles, sent to a human as a question = **nitpick**
- an audit that renamed but never asked "should this exist?" = **nitpick**

## .see also

- `rule.always.fix-forward-under-scouts-honor` (driver) — the fix is in scope; the audit is the fix
- `rule.require.domain-discovery-for-term-proposals` (architect) — the discovery the audit reruns

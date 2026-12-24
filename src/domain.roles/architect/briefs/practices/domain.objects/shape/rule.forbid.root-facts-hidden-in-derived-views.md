# tldr

## severity: blocker

a derived view carries only what it derives. every field in a ledger, report, cache, projection,
index, or summary must trace to a source fact outside the view.

a field with no source is a root fact in disguise. move it to a home of its own, then let the view
derive from it.

---
---
---

# deets

## .what

a **derived view** = any artifact built from other facts: a ledger, a report, a read model, a
cache, a search index, a rollup, a summary table. its contract: delete it, rebuild it from its
sources, get the same result back.

a **root fact** = a fact that is true only because it was recorded: a payment, a spend day, a
choice a surfer made, a terms change, a card's state at the payment processor.

the rule: a derived view never carries a root fact. each of its fields traces to a source outside
the view.

## .why

a root fact hidden in a view breaks the view's one promise — that it is rebuildable — and does it
silently:

- **the rebuild loses it.** drop the view after a defect, rebuild from the sources, and the hidden
  fact is gone. no source kept it
- **the view becomes authoritative by accident.** decisions read it as if it were derived, while it
  is the only copy. no one owns its correctness, because no one knows it is a source
- **audit breaks.** "where did this value come from?" has no answer one hop away
- **the fact gets no lifecycle of its own.** no versions, no scope, no history — it rides the
  view's shape, which was built for a different purpose

## .the test

walk the view field by field. ask: **"which fact outside this view does this field come from?"**

| answer | verdict |
|---|---|
| names a source (a payment, a rental row, a canceled lesson) | ✅ derived — keep it |
| a pure fold of other fields in the view (a sum, a count, a latest) | ✅ derived — keep it, or compute it on read |
| "it was written here" / no source | ❌ a root fact in disguise — move it out |

## .how — the fix

1. name the fact the field really records — the fact in the world, not the column name
2. give it a home of its own: a root entity or root event, with the identity, scope, and history
   the fact needs. decide its cardinality first: one per what?
3. the view reads that home, or cites it as evidence, like any other source
4. confirm: drop the view, rebuild from sources, diff — no field lost

## .how it sneaks in

the usual path: a view gets a parent row or header for structural reasons — a place to hang
records, a lock target, a join key. the slot is handy, so per-subject facts land in it. the slot
existed; the fact did not belong there.

watch for:

- a "header", "account", or "summary" row on a ledger with fields beyond its key
- a cache or index that a write path updates directly, with no source write beside it
- a report table that ops edit by hand
- a status field on a read model that no event or entity sets

## .examples

### 👎 bad — a ledger header carries the surfer's payment terms

```
LessonCreditLedger    surfer, plan, payer        ← plan: written here when the surfer first bought credit
LessonCreditEvent     purchase | draw | …        ← each cites a payment, a lesson day, a lesson
```

`plan` traces to no source. rebuild the ledger and every surfer's prepaid / pay-later status is
gone — and the desk, which pauses lessons by plan, reads it as truth.

### 👍 good — the fact gets its own home; the ledger only derives

```
LessonPaymentTerms                                       a root entity, versioned, scoped
  surfer, scope, terms, payer, effectiveAt               ← the fact the header hid

LessonCreditLedgerRecordOfTransactionEvent               a derived record
  kind, amount, intendedFor, evidence[] → its source     ← every field traces out

LessonCreditLedgerReportOfBalance                        a pure fold of the records
```

### 👎 bad — a cache that is the only copy

```ts
// the profile cache is the only place `preferredLessonHour` is ever written
await cacheSurferProfile.set({ surfer, preferredLessonHour: input.hour });
```

### 👍 good — write the source; the cache derives

```ts
await daoSurferLessonPreference.upsert({ surfer, preferredLessonHour: input.hour });
await cacheSurferProfile.del({ surfer }); // rebuilt from sources on next read
```

## .scope

applies to every artifact whose role is to derive: ledgers, reports, read models, caches, search
indexes, rollups, materialized views, denormalized copies.

does not apply to a root entity or root event — they are the sources. a root may carry a pure
derived field for speed (a cached total) only when the field is rebuilt from its own records on
every write, and the rebuild is tested.

## .enforcement

- a field in a derived view that traces to no source outside the view = **blocker**
- a decision (a pause, a refund, an invoice pause) that reads a field which exists only in a derived
  view = **blocker**
- a derived view with no rebuild path from its sources = **blocker**

## .see also

- `rule.require.double-entry-ledger` (domain.transactions) — the ledger case: a money total derived
  from its records
- `philosophy.entities-are-materialized-from-events` (domain.events) — the facts are the record;
  the entity is their conclusion
- `rule.require.materialized-entities` · `rule.forbid.replay-on-read` (domain.events) — the
  conclusion, committed with each fact and rebuilt from them
- `rule.forbid.analytical-scans-on-live-storage` (domain.taxonomy) — a report reads an analytical
  copy, never live storage

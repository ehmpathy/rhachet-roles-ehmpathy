# tldr

## severity: nitpick

when the only reason for a "change event" is to keep history, version the entity instead.

an event earns its own object when it carries what a version cannot: its own evidence, or a fact
other ledgers materialize from.

---
---
---

# deets

## .what

two ways to keep the history of a value that changes:

| shape | objects | history lives in |
|---|---|---|
| **versioned entity** | one entity, one row per subject + a version per update | the entity's versions |
| **entity + change event** | one entity + one `…ChangeEvent` (or `…SetEvent`) per change | the events |

prefer the versioned entity, unless the event carries a fact a version cannot.

## .why

- **one fewer object.** the change event restates the entity's fields with a timestamp — what a
  version already is
- **one source of truth.** with both, the entity and its latest event can disagree after a partial
  failure; with versions, the current row and its history are one write
- **the lock target survives.** a single row per subject is the natural `select … for update`
  target; an event-only model needs an extra lock row or an advisory lock

## .when the event earns its place

keep a separate event when it carries what a version cannot:

- **its own evidence** — the change cites a root fact (a signed contract, a payment) that the entity
  does not carry
- **a fact others materialize from** — other ledgers or services consume the change as an event in
  its own right
- **an act with no resultant state** — the deed matters even when the value ends where it began

## .the test

list the event's fields. **are they the entity's fields plus a timestamp?** yes → version the
entity. no — the event carries evidence, consumers, or an act of its own → keep the event.

## .examples

### 👎 bad — an event that only restates the entity

```
RentalPlanTerms            surfer, scope, terms, payer
RentalPlanTermsSetEvent    surfer, scope, terms, payer, effectiveAt
```

the name `…SetEvent` also breaks the mechanic rule `rule.require.domain-event-suffix`: an event is
named for what happened, in the past tense, with the `Event` suffix.

### 👍 good — a versioned entity

```
RentalPlanTerms   unique (surfer, scope); updatable terms, payer, effectiveAt
                  each update keeps a version
switch date = effectiveAt of the first version whose terms ≠ payAfter
```

## .enforcement

- a change event whose fields are the entity's fields plus a timestamp = **nitpick**

## .see also

- `philosophy.entities-are-materialized-from-events` (domain.events) — facts are the record; this
  rule asks whether a change is a fact of its own, or just a version of one
- `rule.require.domain-events` · `rule.require.corrected-versions` (domain.events) — keep the event
  where others materialize from it; a version corrects a wrong report
- `rule.forbid.mechanism-shaped-domain-objects` — the stricter twin for objects that carry no fact

# tldr

## severity: blocker

settle a domain object's cardinality before its name: **one per what?**

the answer — per subject, per (subject, scope), or a default with overrides — shapes the key, the
name, and every reader. a name chosen first quietly assumes a cardinality, and the assumption breaks
on the first real case that varies.

---
---
---

# deets

## .what

before a domain object gets a name or a table, answer:

1. **one per what?** — the subject it varies by (a pro? a pro and a tactic? an account and a week?)
2. **can it vary below that?** — does any real case need a different value for a subset?
3. **if yes, is there a sane default?** — a value that applies to "all" until a subset overrides it

the answers fix the unique key. only then name it.

## .why

- **a name smuggles a cardinality.** "the pro's rail" asserts one per pro. no one decided that;
  the phrase did
- **the wrong cardinality is a migration.** a key that must widen from `(pro)` to `(pro, tactic)`
  touches the table, every dao, every reader, and every row
- **real cases arrive late and sharp.** a promo on one tactic, a pilot on one channel, a contract
  for one region — each breaks a key that assumed "all"

## .the pattern — scoped default with overrides

when a value applies to "all" but a subset may differ:

```
unique  (subject, scope)
scope   null      → the default, for every scope under the subject (null has a domain reason)
        a path    → that subtree only, e.g. 'tactic.hunt.ads.online.search.gads'

pick for (subject, target)
        the row whose scope is the longest prefix of the target
        else the null-scope row
        else the declared fallback
```

- one pure lookup transformer; every reader goes through it, so no caller re-derives precedence
- the scope is a taxonomy path, so "covers" is a prefix test, not a hand-kept list
- postgres: a unique key with a nullable column needs `nulls not distinct` (pg15+) or a unique
  index on `coalesce(scope, '')`, else two null-scope rows can land

## .the test

for each proposed object: **"name one real case where two parts of the same subject need different
values."** can name one → the key must carry the scope. cannot → one per subject applies, for now;
record the assumption.

## .examples

### 👎 bad — the name decided the cardinality

```
ProAdsRail   unique (pro)   rail, payer
```

the first promo on one tactic (marketplace pays for google ads, the pro pays for the rest) has no
row to live in.

### 👍 good — cardinality first, then the name

```
ProtoolsLeadgenPaymentTerms   unique (pro, scope)
  scope null              → every leadgen tactic of the pro
  scope '...gads'         → google ads only, overrides the default
  lookup via getOnePaymentTermsForTactic: longest prefix → null scope → aftpaid
```

## .enforcement

- a persisted object keyed without a stated answer to "one per what?" = **blocker**
- a per-subject key where a known real case varies below the subject = **blocker**
- a scoped default with precedence logic outside one lookup transformer = **nitpick**

## .see also

- `rule.require.names-qualified-to-the-ecosystem` — the subject; this rule sets its key
- `howto.dimensional-decomposition` (architect) — walk the axes a value varies on
- `rule.forbid.nullable-without-reason` (mechanic) — the null scope's reason: "applies to all"

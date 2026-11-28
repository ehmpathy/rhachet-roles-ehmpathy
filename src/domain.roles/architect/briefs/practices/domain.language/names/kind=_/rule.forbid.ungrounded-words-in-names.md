# tldr

## severity: blocker

every word in an object, operation, argument, or field name is either found in the backbone's code
or backed by a `domain.terms/` cluster. a word picked at the keyboard is a term proposal with no
evidence.

a name is where a term is born. an op name in a blueprint feels like a label, not a proposal, so
the discovery rules never fire on it — and the word spreads through every stone downstream.

---
---
---

# deets

## .what

for each word of a name (split the camelCase; skip the verb, the cardinality, and connectives),
one of these must stand:

- **found** — the word names a domain object, operation, or field in `ahbode/*` code
- **declared** — a `domain.terms/term=<word>._.choice._.md` cluster backs it, with discovery evidence

a word that is neither is **ungrounded**. use the backbone's word, or run discovery and write the
cluster before the name lands.

a word listed in any cluster's `term.synonyms.forbidden` is never allowed, found or not.

## .why

- an invented synonym hides an extant fact. `trade` hid the pro's service, which svc-protools
  already stores (`StorefrontDefaults.serviceUuid`), so the route planned a new per-pro table row
  that was never needed
- a consistent wrong word passes every consistency check. `rule.require.ubiqlang` asks "one word
  throughout?", never "the backbone's word?"
- a name spreads. the later the word is caught, the more lines a rename costs

## .the test

for each word: does `rhx glossary.check --names '<name>'` print `✅ allowed`? `❓ absent` →
ground it or drop it. `⛔ forbidden` → use the canonical word it names. to list every name in a
file first, run `rhx names.list --from <file>`.

## .examples

the examples come from a surf school (`define.experience._.demo.surf-school`), so they teach the
check and assert no ahbode fact.

### 👎 bad

```
getAllRidersInSpot             # "rider": in no surf-school code; the school's word is "surfer"
```

### 👍 good

```
getAllSurfers({ in: { spot } })   # surfer: the school's own word, found as its Surfer object
```

the measured case, `getAllTradePeersOfPro` (F39): "trade" was in no `ahbode/*` code, and the
backbone says "service" (`StorefrontDefaults.serviceUuid` in svc-protools).

## .enforcement

- a name with an ungrounded word and no term cluster = **blocker**
- a name with a forbidden synonym = **blocker**

## .citations

> "why did you adopt the synonym trade? we already use "Service" no?" … "forbid trade"

source: the wisher, 2026-10-22, gads route (`v2026_10_05.feat-gads-prepaid-and-direct-pay`, F39)

## .see also

- `rule.always.search-the-whole-ahbode-org-for-backbone-groundtruth` — the same search, for names
- `rule.require.domain-discovery-for-term-proposals` (architect) — every noun in a name is a proposal
- `term=service._.choice._.md` — the cluster this case produced
- `rule.always.audit-every-name-on-the-first-name-defect` — the battery this rule joins

---

written by human + beaver 🦫
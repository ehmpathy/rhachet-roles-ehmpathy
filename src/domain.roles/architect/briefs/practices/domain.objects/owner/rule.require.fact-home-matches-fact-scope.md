# tldr

## severity: blocker

own each fact in the service whose scope matches the fact's scope — not in the service of its first
consumer.

the tell is in the name: when a fact's qualified subject is wider than its home service, the fact
lives in the wrong home.

---
---
---

# deets

## .what

every fact has a **scope**: the set of products, lesson kinds, or channels it is true across. every
service has a scope too: what it is about.

the rule: a fact lives in the narrowest service whose scope covers the fact's whole scope. narrower
services read it through a contract; they never own it.

| fact scope | right home | wrong home |
|---|---|---|
| one channel (a board lease for one group lesson) | the channel's service | — |
| one product, many lesson kinds (surf credit, payment terms) | the product's service | a lesson kind's service |
| one surfer, every product (a consent, a skill level, a contact preference) | the surfer's own service | any product's service |

## .why

- **the first consumer is an accident of order.** the first lesson kind to need credit is not the
  owner of credit; it was merely first. the second lesson kind then reads a peer's internals or
  duplicates the fact
- **a narrow home bends the fact.** a lesson kind's service models credit as its own: it assumes it
  is the only drawer, keys on its own ids, and couples the fact's lifecycle to its own deploys
- **moves are migrations.** re-home a fact after a second consumer lands and every table, dao,
  contract, grant, and caller moves with it

## .step zero — split the fact until each part has one scope

before you home a fact, check that it is one fact. a "ledger", "balance", or "account" is often two
facts of two scopes fused: the surfer's credit (product scope) and the use of a leased slice of it
(channel scope). the test: **is the value moved by events from two contexts?** yes → two facts.
split them; home each by the test below; the seam between them is a handoff
(`rule.require.receiver-owns-the-use-of-a-handoff`).

a measured case (a worked example; names illustrative): one "credit ledger" in the surfer account service was debited by the group lesson
service's spend. split, the account service keeps the surfer's credit (purchase, lease grant, lease
return), and the group lesson service keeps its use of each lease.

## .the test

for each persisted fact, compare two scopes:

1. **the fact's scope** — read it off the qualified name (`rule.require.names-qualified-to-the-ecosystem`):
   `SurfAccountCredit…` = the surf account, every lesson kind
2. **the home service's scope** — what the service is about: `svc-group-lessons` = group lessons

| comparison | verdict |
|---|---|
| fact scope ⊆ service scope | ✅ right home |
| fact scope ⊋ service scope | ❌ the fact outgrows its home — move it to the service whose scope covers it |

a second test, for facts not yet named: **"name a second consumer that is not this service's
domain."** if one exists or is planned, the fact belongs above this service.

## .the second-order defect — a sole-drawer assumption

when a shared fact sits in one consumer, that consumer's logic tends to assume it is the only one.
check every computation over the fact: does it assume no other consumer moves it concurrently? a
headroom, quota, or budget check over a shared balance must account for every drawer, or the scope
of what it may draw must be narrowed so it is the only one (`rule.require.declared-fungibility`).

## .examples

a worked example; the `svc-*` names are illustrative, the shape is the lesson.

### 👎 bad — credit owned by the first lesson kind

```
svc-group-lessons
└── SurfAccountCreditLedgerRecordOfTransactionEvent    ← name says "all of the surf account"
    SurfAccountPaymentTerms                             ← name says "all of the surf account"
```

### 👍 good — credit owned by the product; the lesson kind leases a slice and keeps its own use

```
svc-surf-accounts (the surfer's account)
├── SurfAccountCreditLedgerRecordOfTransactionEvent   ← purchase, lease grant, lease return, refund
├── SurfAccountPaymentTerms
└── exposes genCreditLease, getAllCreditLeasesOfLessee, delCreditLease (returns the remainder)

svc-group-lessons
├── its spend against each lease, its own margin             ← channel-scoped, home matches
└── asks for a lease; spends it; at close hands back the remainder. no spend crosses
```

two facts, two scopes: the surfer's credit is product-scoped (`svc-surf-accounts`); the use of a
leased slice is channel-scoped (`svc-group-lessons`). the lease is the seam between them
(`rule.require.receiver-owns-the-use-of-a-handoff`, domain.contracts/isolation).

## .enforcement

- a persisted fact whose qualified scope is wider than its home service's scope = **blocker**
- a computation over a shared fact that assumes a sole consumer, with no narrowed scope = **blocker**
- a fact with a planned second consumer outside the home service, left in place = **nitpick**

## .see also

- `rule.require.names-qualified-to-the-ecosystem` — the qualified name is the scope this rule reads
- `rule.require.declared-fungibility` — narrow what each consumer may draw
- `rule.require.bounded-contexts` (mechanic) — contexts own their facts; others read via contracts
- `rule.require.most-common-denominator` (architect) — the same lift, for operations

# tldr

## severity: blocker

never mirror an intra-org resource. a fact another service of ours owns is read from its owner,
at the moment of decision: no persisted copy, no dao, no snapshot, no cache to decide from. we are
the source; the owner is the one home.

one carve-out: a peer may keep a read-only copy of the fields it acts on, fed only by the owner's
facts (`rule.require.one-writer-per-resource`). no decision rests on that copy; a decision reads
the owner (`rule.require.read-the-owner-at-decision-time`).

extra-org resources are the opposite: we mirror them. a **mirror** = our store's copy of a
vendor's data (a swell-data feed, a payment processor), kept for one purpose: a **cache**, so we read the vendor's
facts from our own store rather than the vendor's api at each use.

---
---
---

# deets

## .the line

| the resource | owner | rule |
|---|---|---|
| intra-org: a fact one of our services writes (a board lease, a rental price, a payment terms version) | that service | read the owner. never mirror |
| extra-org: a fact a vendor keeps (swell-data feed reports, payment processor charges) | the vendor | mirror it into our store, as a cache |

## .the term

`mirror` has one sense here: our cache of an extra-org resource. a copy of an intra-org fact is
not a mirror; it is a defect, a second home.

## .the test

for each persisted object, record, or cache in a service: who writes the fact it keeps?
- this service → its own fact
- another service of ours, fed only by the owner's facts, read-only, and never decided from → an
  event-fed copy, allowed
- another service of ours, by any other path (a client call, a hand fix), or decided from → a
  second home. delete it; read the owner
- a vendor → a mirror, allowed

mechanical form: a set op whose value comes from an intra-org client call (`svc*.get…` →
`dao.upsert`, or → a cache read later in place of the owner) is a second home. blocker.

## .the tells

prose that names a second home for an intra-org fact: "mirror", "local copy", "local view",
"snapshot of", "cached until", "kept as it was", "rebuilt from". a label never excuses the
structure: grade what the code reads and writes, not what the prose calls it.

## .why

- one writer, one home per fact (`rule.require.one-writer-per-fact`); a second home drifts
- location is ownership: an object in a service's `domain.objects/` reads as that service's fact,
  so the next author writes it and decides from it
- a scarce resource kept in two homes can be granted twice: two consumers each believe they may
  spend the same credit (`rule.require.allocation-by-the-owner-alone`)
- we control every intra-org owner, so its failure is ours to fix at the owner, never a reason
  to keep a copy (`rule.forbid.workarounds-for-intra-org-outages`)

## .enforcement

- a persisted object, dao, or cache in one service that keeps a fact another service of ours
  owns, fed by any path but the owner's facts = **blocker**
- a decision made from an event-fed copy rather than the owner = **blocker**

## .see also

- `rule.require.one-writer-per-resource` (domain.events) — the read-only, event-fed copy this rule allows
- `rule.forbid.workarounds-for-intra-org-outages`
- `rule.require.read-the-owner-at-decision-time`
- `rule.require.domain-ownership-registry`
- `rule.require.one-writer-per-fact`

---

written by human + beaver 🦫
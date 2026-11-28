# tldr

## severity: blocker

a decision that rests on an intra-org fact reads that fact from its owner at the moment it
decides. never from a local record, a prior tick's answer, or a cache. the read and the decision
are one step; a failed read is a failed decision.

---
---
---

# deets

## .what

- 👎 a cron tick refreshes a local copy; a later op decides from the copy
- 👎 the decision reads a cached answer "to save a call"
- 👍 the decision op calls the owner's contract, then decides on the response it got

## .why

- the owner may have changed the fact since any earlier read (a lease revoked, a price set)
- a decision on an old answer is a decision the owner never authorized
- one read per decision keeps the owner the only authority, and makes its load visible to it;
  a load problem is fixed at the owner, which we control

## .enforcement

- a decision on an intra-org fact that reads a local copy or a cache = **blocker**
- a decision whose owner read can fail silently into an older answer = **blocker**

## .reaction vs decision

a reaction to a past event acts on the event's payload (`rule.require.self-contained-facts`,
`rule.forbid.thin-notifications`): never call back to learn what the fact was. a decision on the
current state of a scarce or mutable resource another of our services owns reads the owner at that
moment. the two rules cover different acts, so they do not conflict.

## .see also

- `rule.forbid.mirrors-of-intra-org-resources`
- `rule.forbid.workarounds-for-intra-org-outages`
- `rule.require.self-contained-facts` (domain.events) — the bound: a reaction reads the fact, a decision reads the owner

---

written by human + beaver 🦫
# tldr

## severity: blocker

never design a dependent to tolerate a failure of one of our own services. we control every
intra-org owner, so its failure is fixed at the owner, by us. when an intra-org dependency fails,
the dependent fails fast and alarms: no decision on stale data, no cache, no fallback, no bypass,
no "keep the prior". a bounded retry or a requeue that waits for the owner's true answer is no
workaround.

---
---
---

# deets

## .why — fault tolerance against ourselves is redundant

a dependent that guards against its own org's service treats that service as a stranger. we own
it: we can make it available, alarm on it, and fix it. to also build tolerance into every
dependent is the same error as five backup databases for each table: cost and copies with no
gain, since the cure is at the owner.

and each tolerance is a hazard of its own:
- it needs a copy of the owner's truth to decide on, and a copy is a second home
  (`rule.forbid.mirrors-of-intra-org-resources`)
- it is a second design, rarely run, so it is the least tested path, run at the worst moment
- it hides the incident: the system limps on stale data, and the owner goes unfixed

## .what

| 👎 a workaround | 👍 fail fast |
|---|---|
| the owner is down → decide on the last answer we saw | the owner is down → throw, alarm, no decision this tick |
| a read fails → use the latest cached value, flagged stale | a read fails → throw; each unit fails alone, so other units stay alive |
| "the owner down for a day → no one affected by the outage itself" | the owner down → an incident, fixed at the owner |

the unit of failure is the decision that needed the fact: that unit throws; units that did not
need it proceed. one op isolates each unit's failure from the rest of a cron tick, so a throw in one
unit leaves the others alive.

## .scope

- intra-org dependencies (our services, our databases): a decision on stale, cached, fallback, or
  bypass data is forbidden
- not a workaround, on either side: a bounded retry of a transient fault
  (`rule.require.retry-with-backoff`), and an async task that requeues until its peer's fact
  arrives (`rule.require.async-tasks`). each waits for the owner's true answer; none decides
  without it
- extra-org dependencies (a vendor's api): we do not control the vendor, so a mirror (our cache of
  the vendor's data) is fine too

## .the test

search the design for "when X is down", "on a cache miss", "stale", "fallback", "keeps its
prior", "decides on the mirror", "bypass", "proceeds without". each hit on an intra-org
dependency is a workaround.

## .enforcement

- a decision on stale, cached, or fallback data when an intra-org owner fails = **blocker**
- an availability goal ("the refund flow survives an svc-x outage") met by a design in the dependent =
  **blocker**

## .see also

- `rule.forbid.mirrors-of-intra-org-resources`
- `rule.forbid.guards-that-open-on-their-own-failure`
- `rule.require.retry-with-backoff` · `rule.require.async-tasks` (domain.transactions) — the waits
  this rule allows
- `rule.require.failfast` (mechanic)

---

written by human + beaver 🦫
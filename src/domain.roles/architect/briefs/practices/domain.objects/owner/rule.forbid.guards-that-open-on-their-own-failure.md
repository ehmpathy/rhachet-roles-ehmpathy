# tldr

## severity: blocker

a guard (a lock, a gate, a limit, a check) that errors refuses the act it guards. when the guard
itself errors, the act it guards does not run. never "on a lock fault, proceed without the lock".

---
---
---

# deets

## .what

- 👎 the mutex cache is down → the write proceeds without the lock, flagged `lockBypassed`
- 👎 the credit check errors → the spend continues, alarmed
- 👍 the mutex cache is down → no write this tick, alarm; the guard's owner is an incident, fixed
  by us

## .why

- a guard that opens on its own failure guards only the happy path, where it was least needed
- the bypass is the rarest path, so it is the least tested one, and it runs in an incident
- a "safe direction" argument (a pause is harmless, so pause unlocked) still lets two writers
  race on one resource; the race is the defect the lock exists to prevent

## .enforcement

- a guarded act that proceeds when its guard errors = **blocker**
- a flag that records a bypass (`lockBypassed`, `checkSkipped`) = **blocker**: the flag is the
  confession

## .see also

- `rule.forbid.workarounds-for-intra-org-outages`
- `rule.require.safe-by-default` (ergonomist)
- `rule.forbid.action-on-failed-reads` (mechanic) — the same family: a failed read never becomes an act

---

written by human + beaver 🦫
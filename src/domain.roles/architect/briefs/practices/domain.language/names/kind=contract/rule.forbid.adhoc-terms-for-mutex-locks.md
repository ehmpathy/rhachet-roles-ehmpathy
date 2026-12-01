# tldr

## severity: blocker

never name a mutual-exclusion guard with an adhoc term — lease, hold, claim, reservation, slot,
token, guard, gate, baton, semaphore (for a single acquirer), or a bare "lock".

the one ubiquitous term is **mutex lock**, and the one mechanism is `withSimpleMutex` from
`with-simple-mutex`. every mutex lock, in every service, carries both.

---
---
---

# deets

## .what

an **adhoc term** = a word the author picked for this one lock, out of reach of the shared
vocabulary. each new mutex lock tempts a fresh word ("write lease", "run claim", "job slot"), and
the codebase ends up with five words for one concept.

an **adhoc mechanism** = a hand-built mutex: a lock table, a token column, a renew loop, a revoke
op, a lambda's reserved concurrency used as a run-once guard.

the forbid: no mutual-exclusion guard may carry any name but **mutex lock**, in its folder,
operations, types, and prose; and none may be built by hand where `withSimpleMutex` applies.

| adhoc term | why it is forbidden |
|---|---|
| lease | a domain grant of a resource not owned (a credit lease) |
| hold | banned in every sense; the domain refusal is an enable refusal, and a lock is taken |
| claim | a domain fact in insurance and in task queues |
| reservation | a domain word for a seat or a slot set aside |
| slot, token, baton, gate, guard | vague; each reads as a different mechanism |
| semaphore | a counted guard with n acquirers; wrong when n = 1 |
| bare "lock" | hides which kind (record, advisory, file, mutex). as a verb it stands: one locks, or acquires, the mutex (`rule.require.mutex-locks-named-mutex`) |

## .why

- **one concept, one word.** five names for one mechanism make every reader check whether they are
  five mechanisms (`rule.require.ubiqlang`)
- **adhoc terms collide with the domain.** most of the candidates already mean a domain fact; a lock
  that borrows one makes the fact and the mechanism unreadable apart
- **search breaks.** a search for `withSimpleMutex` should find every mutual-exclusion guard in the
  system; each adhoc name or hand-built lock hides one from it
- **hand-built mutexes get the hard parts wrong.** atomic acquire, expiry of a stalled acquirer, fail
  fast past the expiry, release only if still ours — `withSimpleMutex` implements each once, tested

## .the test

search the design for the adhoc terms in the table, and for lock tables, token columns, renew or
revoke ops, and reserved concurrency used as a guard. for each hit, ask: **"does it let one acquirer
at a time act?"** yes → `withSimpleMutex`, named mutex lock.

## .examples

### 👎 bad — three adhoc terms, one hand-built table

```
ProtoolsLeadgenGoogleAdsCampaignWriteLease   (a sql table + dao + renew + revoke)
withJobRunClaim
cronDriveStop: reserved concurrency 1
```

### 👍 good — one term, one mechanism

```
setCampaignStatusUnderMutexLock = withSimpleMutex(_setCampaignStatus, { key: ({ pro }) => `campaign.${pro.uuid}`, cache })
withJobRunMutexLock             = withSimpleMutex(run, { key: () => 'job-run', cache })
cronDriveStop                   = withSimpleMutex(_cronDriveStop, { key: () => 'cronDriveStop', cache, acquire: { timeout: { milliseconds: 0 } } })
```

## .enforcement

- a mutual-exclusion guard named with any adhoc term = **blocker**
- two mutual-exclusion guards in one system named with two different terms = **blocker**
- a hand-built mutex (lock table, renew loop, revoke op, reserved concurrency as a guard) where
  `withSimpleMutex` applies = **blocker**

## .see also

- `rule.require.mutex-locks-named-mutex` — the positive pair
- `rule.require.ubiqlang` (mechanic) — one canonical word per concept
- `rule.forbid.term.addition.synonym` (architect) — no synonym for an extant term
- `rule.require.term-collision-check` — why the adhoc candidates collide
- `with-simple-mutex` readme (`rhx git.repo.get lines --in ehmpathy/with-simple-mutex --paths 'readme.md'`) — the mechanism, its isolation tiers, and its caveats (not fenced, not reentrant). install it where a guard is needed; this package does not depend on it
- `rule.forbid.overloaded-terms` — `simple` is on its list, but a name a package exports (`withSimpleMutex`) is cited as code

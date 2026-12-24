# tldr

## severity: blocker

name a mutual-exclusion lock a **mutex lock**, always. never call it a lease, a hold, a claim, a
reservation, or a bare "lock".

reserve "lease" for a time-bound grant of a resource the lessee does not own, such as a credit lease.

build every mutex lock with `withSimpleMutex` from `with-simple-mutex`. the cache you pass sets
its scope: in-memory per process, local disk per machine, s3 across machines.

---
---
---

# deets

## .what

a **mutex lock** = a guard that lets one acquirer at a time do a thing (write a campaign, run a
job, mutate a row), so two writers cannot interleave. it is mechanism, not domain: it grants no
resource, only a turn.

the name says what it is: `…MutexLock`, `setXMutexLock`, `withXMutexLock`, `getOneMutexLockWaitAction`.
even when it has an expiry and a token, as many do, it stays a mutex lock.

## .why

- **"lease" is a domain word.** a lease grants use of a resource the lessee does not own, may not use
  in full, and may lose midway (a credit lease). a mutex lock that borrows the name collides with it,
  and a reader cannot tell a turn from a grant
- **"hold", "claim", "reservation" collide too.** each already names a domain fact (an enable refusal, an
  insurance claim, a booking); "hold" is banned in every sense
- **a bare "lock" hides the kind.** a row lock, an advisory lock, a file lock, and a mutex differ in
  scope and failure mode. "mutex" names the guarantee the reader relies on: one acquirer at a time
- **the expiry is an attribute, not a different concept.** a mutex lock with a ttl is still a mutex;
  call the ttl `expiresAt`, not the whole guard a lease

## .the verb and the object

the ban is on the guard's name, never on the verb. to take a turn is to lock, or to acquire, the
mutex: the mechanic's term brief on the banned word offers `lock` as the sharper word for "a grip
acquired" (`lang.terms`, mechanic), and that stands. the object that grants the turn is a **mutex
lock**, never a bare "lock".

## .the test

for each lock-like name, ask: **"does it grant a resource, or only a turn?"**

| it grants | name it |
|---|---|
| a turn: one acquirer at a time, no resource consumed | **mutex lock** |
| a resource for a time, not owned, may be revoked | **lease** |

## .examples

### 👎 bad

```
ProtoolsLeadgenGoogleAdsCampaignWriteLease     ← a turn to write, named like a resource grant
setCampaignStatusUnderLease
```

### 👍 good

```
setCampaignStatusUnderMutexLock = withSimpleMutex(_setCampaignStatus, {
  key: ({ pro }) => `campaign.${pro.uuid}`,    ← one writer per pro at a time
  cache,                                       ← s3: one mutex lock across every lambda
})
genCreditLease                                 ← a real lease: credit, not owned, revocable
```

## .enforcement

- a mutual-exclusion guard named lease, hold, claim, or reservation = **blocker**
- a mutual-exclusion guard named a bare "lock" where "mutex lock" applies = **blocker**, the same
  grade as its forbid twin (`rule.forbid.adhoc-terms-for-mutex-locks`)
- a mutex lock built by hand where `withSimpleMutex` applies = **blocker**
  (`rule.forbid.adhoc-terms-for-mutex-locks`)

## .see also

- `rule.require.term-collision-check` — review each name against the domain's extant words
- `rule.forbid.adhoc-terms-for-mutex-locks` — the forbid twin
- `rule.forbid.term=hold` (mechanic) — `lock` as the verb for a grip acquired
- `rule.forbid.mechanism-shaped-domain-objects` — a mutex lock is mechanism; keep it out of the domain's nouns
- `rule.require.one-writer-per-fact` — the mutex lock guards the one writer's turn

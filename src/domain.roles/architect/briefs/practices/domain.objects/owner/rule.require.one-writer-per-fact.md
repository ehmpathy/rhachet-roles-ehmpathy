# tldr

## severity: blocker

every mutable fact has exactly one writer: one operation path, inside the service that owns it, that changes it.

other paths in that service call that writer; they never write the fact themselves. a peer service
never writes it either: it calls an endpoint that exposes the owner's domain operation, or publishes
its own fact for the owner to decide on (`rule.require.one-writer-per-resource`).

---
---
---

# deets

## .what

a **fact** = one piece of state the domain cares about: a lesson's status, a surfer's payment terms,
a ledger balance, a card's state.

a **writer** = an operation path that changes that state.

the rule: name the one writer of each mutable fact. every other path that wants the fact changed
calls that writer, which applies the guards (pauses, leases, refusals, idempotency) in one place.

## .scope

this rule grades one service's write paths. across services, the house event rules govern:
`rule.require.one-writer-per-resource` (one owner writes; a peer copy stays read-only, fed by the
owner's facts) and `rule.forbid.multiple-writers-per-resource` (two services that write one
resource). a peer reaches the writer only through the owner's domain-operation endpoint, or by a
fact of its own (`rule.forbid.command-messages`, `rule.require.consumer-decides`).

## .why

- **two writers race.** each one's guard protects only its own path. the refund flow pauses a lesson
  under a lease and a pause check. a deployment apply that also declares the status re-enables it,
  and it never reads the lease or the pause
- **the guard is only as strong as its weakest path.** a pause that one writer honors and another
  skips is not a pause
- **the fact has no single truth.** with two writers, "who set this, and why" has two answers. audit
  records from one writer miss the other's changes
- **fixes go to one path, and the bug lives on in the other.**

## .the test

for each mutable fact in a design:

1. **list every operation that can change it,** indirect ones too: a declarative apply, a sync, a
   migration, a vendor ui, an sdk call that sets a field as a side effect
2. **count them.**

| count | verdict |
|---|---|
| one | ✅ |
| more than one | ❌ pick the writer; route the rest through it, or strip the fact from their payload |

the indirect writer is the one that hides: a declarative resource apply that carries a `status`, a
`budget`, or an `owner` field writes that field, whether or not the author meant it to.

## .how

- **strip the field** from every payload that is not the writer's (e.g. the deployment apply omits
  `status`, so a new resource lands in a safe default)
- **route the intent** through the writer (e.g. the schedule sync asks `setLessonStatusUnderMutexLock`
  to enable, and the pause check decides)
- **record the writer** beside the fact in the blueprint, so a new path has to name itself as a
  second writer to add one

## .examples

### 👎 bad — two writers of lesson status

```
lesson status
├── setLessonStatusUnderMutexLock   mutex lock + pause check  (the cancel flow, the refund flow)
└── setLessonsByDeployments         declares status on apply  (the schedule sync)
    → a weekly apply re-enables what the refund flow paused
```

### 👍 good — one writer

```
lesson status
└── setLessonStatusUnderMutexLock   the only writer; mutex lock + pause check
    ├── the cancel flow     asks to pause
    ├── the refund flow     asks to pause
    └── the schedule sync   asks to enable; the deployment apply omits status, so new lessons land paused
```

## .enforcement

- a mutable fact with two or more writers = **blocker**
- a declarative payload that carries a field another path owns = **blocker**
- a blueprint that does not name the writer of a persisted, mutable fact = **nitpick**

## .see also

- `rule.require.fact-home-matches-fact-scope` — which service owns the fact; this rule: which path writes it
- `rule.require.one-writer-per-resource` · `rule.forbid.multiple-writers-per-resource` (domain.events) — the same law across services
- `rule.forbid.mechanism-shaped-domain-objects` — a row that exists only to serve a mechanism
- `rule.forbid.action-on-failed-reads` — what the one writer does when its guard cannot read
- `rule.require.idempotent-operations` (architect) — the one writer converges on retry

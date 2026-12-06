# catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-record-status.vs=async-task

a crossref of two terms: the tactic `exclude-via-record-status`, and `pattern=async-task` (domain.transactions). each is defined in its own brief; this one declares only how they relate.

## .what

they are one lifecycle, at two scales.

| | the converger's record | an async task |
|---|---|---|
| the record stands for | one act on a supplier | one outcome a domain owes |
| the lifecycle | `QUEUED → ATTEMPTED →` the status the act reached | `QUEUED → ATTEMPTED → FULFILLED · FAILED · CANCELED` |
| the move to `ATTEMPTED` | a guarded edge under an optimistic lock: one call goes on | the same |
| what `ATTEMPTED` says | a call took it; the step may have landed | a pass began; it may have finished |

## .the case they share: stuck in `ATTEMPTED`

a call moves the record to `ATTEMPTED`, and then crashes. no call will ever move it on. the exclusion that kept two calls apart now keeps every call out.

an async task answers this with a timeout: a task still `ATTEMPTED` after a set time (fifteen minutes is a common choice) is treated as a pass that failed, and is run again. the converger's record takes the same answer.

```ts
// router: an attempt older than the timeout is a call that crashed; this call may take it over
if (sms.status === 'ATTEMPTED' && !isAttemptStale({ sms, timeout: { minutes: 15 } })) return sms; // a live call has it
```

## .what the retry may do, and may not

a retry of an `ATTEMPTED` record does not know whether the step landed. so:

| the supplier | the retry |
|---|---|
| takes an idempotency key | repeats the step with the same key (`tactic=exclude-via-idempotency-key`). the supplier answers with the first result. safe |
| can be asked "did this land?" by a key of ours | reads first (`tactic=get-from-supplier`), then steps only if absent |
| neither | repeats the step, and may act twice. that is a declared assumption, with what the surfer sees when it breaks; or the record goes to a human |

the timeout must exceed the longest a live call can take. shorter, and a retry runs beside a call that is merely slow: the exclusion is void.

## .where the two meet in one record

an act driven by an async task needs one lifecycle, not two. the task's unique key is the act's exid; the task's `ATTEMPTED` is the exclusion; the supplier's ref is recorded on the task, or on the record the task owns. a second status beside it would be a second fact to keep in step.

## .see also

- `catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-record-status` — the tactic
- `pattern=async-task` · `rule.require.async-tasks` (domain.transactions) — the task
- `pattern=guarded-status-transitions` (domain.transactions) — the edge both use
- `rule.forbid.steps-before-their-record` — why the record, and its `ATTEMPTED`, come before the step

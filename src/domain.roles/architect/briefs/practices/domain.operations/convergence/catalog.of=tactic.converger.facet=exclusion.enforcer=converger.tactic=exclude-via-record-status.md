# catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-record-status

a member of `catalog.of=tactic.converger._`. facet `exclusion`: what lets only one of two calls take the step, while the record cannot yet show it. enforcer `converger`: our storage excludes the twin, on our record. the peer of `tactic=exclude-via-idempotency-key`.

## .the move

before the step, move our record's status by a guarded edge, under an optimistic lock. storage accepts the write from one call, and refuses the other.

```ts
// mark it attempted: QUEUED → ATTEMPTED; storage refuses the write if the version moved
const smsAttempted = await daoSms.upsert(
  { sms: sms.clone({ status: 'ATTEMPTED' }) },
  { ifVersion: sms.version },
);
```

the call that loses gets storage's refusal. its retry finds the ref, and returns.

## .why

two calls of the converger can both read "no ref". a check in code cannot part them (`rule.forbid.check-then-write`); a conditional write can, since only storage sees both.

## .the status it leaves

`QUEUED` (recorded, not yet tried) → `ATTEMPTED` (one call took it; the step may have landed) → the status the act reached. a record that sits `ATTEMPTED` with no ref is the crash window of `tactic=set-own-record`, now visible: a retry may repeat the step, or a human may look.

## .the failure it prevents

two sends under load: a webhook delivered twice within a few milliseconds, both calls past the read, both through the sdk.

## .relations

- `tactic=set-own-record` — the record this status sits on
- `tactic=exclude-via-idempotency-key` — the exclusion for the crash window, where the supplier takes a key
- `pattern=optimistic-lock` · `pattern=guarded-status-transitions` (domain.transactions) — the moves at the write

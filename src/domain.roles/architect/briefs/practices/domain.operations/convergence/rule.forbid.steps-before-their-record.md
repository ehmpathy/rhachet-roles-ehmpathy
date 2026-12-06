# rule.forbid.steps-before-their-record

## .what

where a converger keeps its own record of an act, never take the step before the record exists. findsert the record first, with a null ref; mark it attempted; then take the step; then record the ref.

a record written only after the step cannot exclude a second call, and cannot show an attempt that crashed.

## .why

- **two calls at once both find none.** the record is the only place a second call could see the first. while it does not exist, both pass the read, and both take the step
- **a crash leaves no trace.** the supplier has the act; we have naught. the retry repeats the step, and no one can tell that it did
- **it looks correct.** a retry of a finished act converges, so tests of one call at a time pass. the defect shows only under load, or after a crash

## .the smell

- `findByUnique`, a return if found, then the sdk call, then the first write of the record
- a record with a non-null supplier ref in its type: it could never have been written before the step
- no status on the record that says "attempted"

## .the cure

`catalog.of=tactic.converger.facet=record.enforcer=converger.tactic=set-own-record`, with `catalog.of=tactic.converger.facet=exclusion.enforcer=converger.tactic=exclude-via-record-status`:

1. findsert the record by its exid, ref null, status `QUEUED`
2. return if the ref is set
3. move the status `QUEUED → ATTEMPTED`, under an optimistic lock
4. take the step
5. record the ref

## .enforcement

- a step on a supplier that tracks only an event, taken before our record of it exists = **blocker**
- a record of an act with no status that says an attempt began = **blocker**
- a record of an act whose supplier ref cannot be null = **nitpick**: it is the type that forces the defect

## .see also

- `catalog.of=tactic.converger._.example=negative.sms-via-own-record-with-no-exclusion` — the failure, as found in production
- `catalog.of=tactic.converger._.example=positive.sms-via-own-record` — the cure, in code
- `rule.forbid.check-then-write` (domain.transactions) — the race, at one write
- `rule.forbid.idempotency-keys-as-unique-keys` · `rule.forbid.refused-twin-creates-thrown-as-failures` — the peer hazards of a converger

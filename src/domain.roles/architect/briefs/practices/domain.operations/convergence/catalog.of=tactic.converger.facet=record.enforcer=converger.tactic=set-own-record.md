# catalog.of=tactic.converger.facet=record.enforcer=converger.tactic=set-own-record

a member of `catalog.of=tactic.converger._`. facet `record`: where "what is" is known. enforcer `converger`: a record of ours, with the supplier's ref. the peer of `tactic=get-from-supplier`.

## .the move

a domain object of ours stands for the act. it has two halves, in one converger:

1. **find it, before the step.** findsert our record by its exid, with a null ref. a ref says the act landed: the end is reached. no ref says it has not: take the step
2. **record the ref, after the step.** write the supplier's ref (its primary key for what it made) onto our record, with the status the act reached

```ts
const sms = await daoSms.findsert({ sms: new Sms({ ...input, supplierRef: null, status: 'QUEUED' }) });
if (sms.supplierRef) return sms;

const sent = await context.sdkSms.sendMessage({ to: sms.to, text: sms.text });
return daoSms.upsert({ sms: sms.clone({ supplierRef: sent.ref, status: 'REQUESTED' }) });
```

## .when

the supplier tracks only an **event**: an sms sent, a charge made, a letter mailed. no entity persists there that we can read by a key of ours, so no end exists at the supplier. our record makes one: the step "send" becomes the end "this sms is sent".

## .why

the ref is the recorded outcome: null says "not landed", set says "landed". the next compare reads it, and so does every later fact from the supplier (a delivery webhook finds our record by the ref).

## .the rule inside it

route on the **recorded outcome**, never on the **call**. "did this call make the record?" is a fact only this call knows: after a crash between the record and the step, the retry reads "not new", skips, and the act never lands.

the branch is an `operational.router`: a retry is a case the domain intends, and its path is "the end is reached".

## .the two windows

the record cannot show a step that is underway. each window is closed by an exclusion.

- **two calls at once** both read "no ref": `tactic=exclude-via-record-status`
- **a crash after the step, before the ref**: `tactic=exclude-via-idempotency-key`, where the supplier takes a key. where it does not, a retry repeats the step: declare that as an assumption, with what a surfer sees when it breaks

## .the failures it prevents

- find, send, then record: two calls both send, and a crash after the send leaves no trace
- `if (!lesson.confirmationSentAt) send(…)`: a flag in each caller, which the next caller skips
- an act with no trace of what the supplier called it: no way to tie a later webhook to the act

## .relations

- `tactic=assign-exid` — the key this record is found by
- `define.operational.guard-vs-router` — the router, and the guard beside it
- `rule.forbid.implicit-assumptions` (domain.constraints) — the crash window, declared

# catalog.of=tactic.converger._.example=positive.sms-via-own-record

a composition from `catalog.of=tactic.converger._` · composition: own record · the supplier tracks only an event: it takes the step, and keeps no entity we can read by a key of ours · tactics: `assign-exid` · `set-own-record` · `exclude-via-record-status` · grain: orchestrator.

## .keeps

an act on the world (an sms, a charge, a letter) lands once per declared end, though the supplier keeps no key for us.

## .the move

our own storage keeps the identity. a domain object of ours stands for the act: unique on a key the caller assigns (`exid`), with the supplier's ref and a status. the converger pairs that record with the raw sdk:

1. findsert our record by its unique key, with a null ref
2. guard: one `exid` with other content is an accident; fail loud
3. route on the recorded outcome: a ref says the act landed, so the end is reached
4. mark the record attempted, under an optimistic lock: only one call goes on
5. take the step, through the raw sdk
6. record the outcome, with the supplier's ref

## .the shape

```ts
class Sms extends DomainEntity<Sms> implements Sms {
  public static unique = ['exid'] as const;      // assigned by the caller, e.g. `lesson-confirmation:${lesson.uuid}`
  public static updatable = ['supplierRef', 'status'] as const; // QUEUED → ATTEMPTED → REQUESTED → SENT → DELIVERED
}

import { daoSms } from '@src/access/daos/daoSms'; // ours alone, so imported; the supplier's sdk rides in context

export const genSmsSent = async (
  input: { exid: string; to: string; text: string },
  context: { database: DatabaseContext; sdkSms: SdkSms },
) => {
  // findsert our record; storage refuses a twin by its unique key
  const sms = await daoSms.findsert({ sms: new Sms({ ...input, supplierRef: null, status: 'QUEUED' }) }, context);

  // guard: one exid, other content, is an accident
  if (!isSameSmsContent({ found: sms, desired: input }))
    throw new ConstraintError('exid already in use for an sms with other content', { exid: input.exid });

  // router: the act landed; the end is reached
  if (sms.supplierRef) return sms;

  // mark it attempted: QUEUED → ATTEMPTED, under an optimistic lock; storage refuses the second call
  const smsAttempted = await daoSms.upsert({ sms: sms.clone({ status: 'ATTEMPTED' }), ifVersion: sms.version }, context);

  // the one imperative step
  const sent = await context.sdkSms.sendMessage({ to: sms.to, text: sms.text });

  // record the outcome
  return daoSms.upsert({ sms: smsAttempted.clone({ supplierRef: sent.ref, status: 'REQUESTED' }) }, context);
};
```

the call that loses gets storage's refusal, and its retry finds the ref.

## .the rules inside it

- **route on the recorded outcome, never on the call.** the ref says what the world is. "is this record new?" says only what this call did: a crash between the record and the send makes the retry skip, and the act never lands
- **the unique key is ours.** the caller builds `exid` from the domain's natural identity (`pattern=supplied-exid`, domain.transactions)
- **the sdk stays raw.** it sends, and knows no dao. the converger alone joins record and call
- **one converger per remote act.** it is the only caller of that sdk method (`rule.forbid.scattered-invariant-guards`)
- **errors carry the key, never the content.** an sms has a phone number and a body (`rule.forbid.pii-egress`)

## .the hazards left

| hazard | structural cure |
|---|---|
| two calls at once | the exclusion above: a guarded status under an optimistic lock |
| a crash after the step, before the record | where the supplier takes an idempotency key, pass it the `exid` (`tactic=exclude-via-idempotency-key`). else the record sits `ATTEMPTED` with no ref, and a retry repeats the step: declare that window as an assumption, or send `ATTEMPTED` records with no ref to a human |

## .the failure it prevents

an orchestrator calls the raw sdk behind `if (!lesson.confirmationSentAt)`. each caller repeats the branch, the next caller skips it, and a retry after a timeout texts the surfer twice.

## .see also

- `catalog.of=tactic.converger._` — the catalog, and the hazards per composition
- `pattern=supplied-exid` · `pattern=unique-constraint-on-natural-key` · `pattern=optimistic-lock` · `pattern=guarded-status-transitions` (domain.transactions) — the parts
- `define.operational.guard-vs-router` — the guard in step 2, the router in step 3
- `.example=negative.sms-via-own-record-with-no-exclusion` — a production shape that lacks step 4, and what that costs

# catalog.of=tactic.converger._.example=negative.sms-via-own-record-with-no-exclusion

a composition from `catalog.of=tactic.converger._` · composition: own record, with no exclusion · tactics: `assign-exid` · half of `set-own-record` · grain: orchestrator. a shape found in production, shown for what it lacks. the full shape: `.example=positive.sms-via-own-record`.

## .keeps

a retry of a sent sms sends naught. it does not keep two calls at once apart.

## .the shape

drawn from a production notifications service, retold in a surf school.

```ts
class Sms extends DomainEntity<Sms> implements Sms {
  public static unique = ['exid'] as const;      // assigned by the caller, e.g. `lesson-confirmation:${lesson.uuid}`
  public static updatable = ['status'] as const; // REQUESTED → SENT → DELIVERED, driven by the supplier's webhooks
}

export const genSmsSent = async (input: { exid: string; to: string; text: string }, context) => {
  // read our record by its unique key
  const smsFound = await daoSms.findByUnique({ exid: input.exid });

  // guard: one exid, other content, is an accident
  if (smsFound && !isSameSmsContent({ found: smsFound, desired: input }))
    throw new ConstraintError('exid already in use for an sms with other content', {
      exid: input.exid,
      hint: 'reuse an exid only to retry the same sms',
    });

  // router: it exists, so the act landed; the end is reached
  if (smsFound) return smsFound;

  // the one imperative step
  const sent = await context.sdkSms.sendMessage({ to: input.to, text: input.text });

  // record the act, with the supplier's ref
  return daoSms.upsert({
    sms: new Sms({ ...input, supplierRef: sent.ref, status: 'REQUESTED' }),
  });
};
```

## .what it gets right

- the unique key is ours, assigned by the caller
- the router reads the record, never a flag of the call
- the record is written after the send, so "exists" means "sent": a retry converges
- the sdk stays raw

## .what it lacks

| gap | what happens | the tactic that closes it |
|---|---|---|
| no record before the step | two calls at once both find none, and both send: two texts | `exclude-via-record-status`, on a record written first |
| no trace of an attempt | a crash after the send leaves no record: the retry sends again, and none can see that it did | the `ATTEMPTED` status of the same tactic; `exclude-via-idempotency-key` where the supplier takes a key |

## .see also

- `.example=positive.sms-via-own-record` — the same composition, with the exclusion
- `tactic=set-own-record` · `tactic=exclude-via-record-status` — the two tactics this shape has half of, and none of

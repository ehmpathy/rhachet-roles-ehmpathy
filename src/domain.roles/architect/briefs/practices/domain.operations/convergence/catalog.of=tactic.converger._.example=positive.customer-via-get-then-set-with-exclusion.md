# catalog.of=tactic.converger._.example=positive.customer-via-get-then-set-with-exclusion

a composition from `catalog.of=tactic.converger._` · composition: get then set, with a borrowed exclusion · the supplier tracks the entity, and lets us search by a key it does not enforce · tactics: `adopt-unique-key` · `get-from-supplier` · `exclude-via-idempotency-key` · grain: communicator.

## .keeps

one customer per surfer email, at a payments vendor that would accept two.

## .the move

get then set, as in `.example=positive.role-via-get-then-set`. one cell differs: the vendor lets us search customers by email, and does not refuse a twin. so two calls at once can both find none, and both create. the create passes an idempotency key built from the request, and the vendor lets one of two identical requests land.

## .the shape

drawn from a declastruct wrapper of a payments vendor, retold in a surf school.

```ts
class DeclaredPaymentsCustomer extends DomainEntity<DeclaredPaymentsCustomer> {
  public static primary = ['id'] as const;    // the vendor's key, known after the create
  public static unique = ['email'] as const;  // our natural key: one customer per surfer email
}

// inside setCustomer, after the read by unique key found none
const customerCreated = await context.payments.customers.create(asCustomerCreate(customerDesired), {
  idempotencyKey: asHashSha256(serialize(customerDesired)), // the whole request: unique key and payload
});
return asDeclaredPaymentsCustomer(customerCreated);
```

## .the rules inside it

- **build the key from the request: the unique key and the payload.** the vendor pins a key to its first request and result. a key from the email alone would replay a failed create, and refuse a corrected one, until the key expires (`rule.forbid.idempotency-keys-as-unique-keys`)
- **the idempotency key is not the unique key.** it names a request, and the vendor forgets it. the email names the customer, and here no one enforces it
- **never a random key per call.** a key that changes on retry dedupes naught
- **the record dedupes; the key only covers a retry.** once the vendor forgets the key, the read by email still finds the customer

## .the hazards left

| hazard | structural cure |
|---|---|
| two calls at once declare one email with two payloads: two keys, and both create | `tactic=exclude-via-mutex`: a short lock on the email around the read and the create. it rests on a read that does not lag, and a lease longer than the create |
| the vendor's read by email lags its writes | none in this composition: a twin can land. declare it as an assumption, with its cost |

where a twin costs too much, keep a record of ours, unique on the email, and let it enforce identity (`.example=positive.sms-via-own-record` shows that composition).

## .the failure it prevents

a timeout after a create succeeds, then a retry of that request, then two customers for one surfer, and a charge on the wrong one.

## .see also

- `catalog.of=tactic.converger._` — the catalog, and the hazards per composition
- `.example=positive.role-via-get-then-set` — the same composition, where the supplier enforces the key
- `tactic=exclude-via-idempotency-key` — the borrowed exclusion

# rule.forbid.idempotency-keys-as-unique-keys.example=negative.customer-create-pinned-by-a-key-from-the-email-alone

an example of `rule.forbid.idempotency-keys-as-unique-keys`, in a surf school. the payments vendor lets us search customers by email, and does not refuse a second customer with the same email.

## .the shape

```ts
// inside setCustomer, after the read by email found none
const customerCreated = await context.payments.customers.create(asCustomerCreate(customerDesired), {
  // 👎 the key is asked to keep one customer per email
  idempotencyKey: asHashSha256(serialize(getUniqueIdentifier(customerDesired))),
});
```

## .how it breaks

1. the lesson checkout declares `{ email: 'kai@example.com', taxId: 'x-123' }`
2. the vendor begins the create, and fails it: the tax id is refused downstream
3. the vendor keeps the key with that failure
4. the checkout corrects the tax id and retries. the email is the same, so the key is the same
5. the vendor sees one key with another payload, and refuses the request
6. kai cannot be made a customer until the vendor forgets the key, a day later

the same pin lands with no failure at all: the board rental checkout declares kai's email with another description inside the window, the read by email lags, and its create is refused.

## .the repair

`catalog.of=tactic.converger._.example=positive.customer-via-get-then-set-with-exclusion`: the key is built from the whole request. the corrected request has its own key, and passes.

## .see also

- `rule.forbid.idempotency-keys-as-unique-keys` — the rule, and what the vendor documents

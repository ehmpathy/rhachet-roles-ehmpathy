# rule.require.root-facts-across-durable-boundaries.example=positive.a-ref-to-the-payment-method

invented, at a surf school. grain: service · way: ref · leak: none.

## .the case

svc-rentals renews a board rental on the surfer's card.

```ts
class RentalAutoRenew { surfer; amount; paymentMethod: RefByUnique<PaymentMethod> }
// to charge: svc-rentals hands the ref to svcPayments, which reads its own record
```

## .the proof

svc-rentals must say which card to charge. a ref is the smallest fact that names it. the card's details never leave svc-payments.

## .see also

- `rule.require.root-facts-across-durable-boundaries`
- `rule.require.root-facts-across-durable-boundaries.example=negative.card-details-copied-into-a-rental.md`
- `rule.require.hermetic-subdomains` (isolation)

# rule.require.root-facts-across-durable-boundaries.example=negative.card-details-copied-into-a-rental

invented, at a surf school. grain: service · way: copy · leak: none beyond the copy itself.

## .the case

svc-rentals renews a board rental on the surfer's card.

```ts
class RentalAutoRenew { surfer; amount; paymentMethod: { brand, last4, exp, vendorId } }
```

## .why it breaks the rule

- svc-rentals now keeps the payer's card details: svc-payments' own facts, copied out
- the copy is a second home; it drifts the day the surfer replaces the card
- svc-payments is intra-org and one call away, so no copy is owed (`rule.forbid.mirrors-of-intra-org-resources`, domain.objects/owner)

## .see also

- `rule.require.root-facts-across-durable-boundaries`
- `rule.require.root-facts-across-durable-boundaries.example=positive.a-ref-to-the-payment-method.md`

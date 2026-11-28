# demo.contract-surface case=5 — a ref, not the secret

law: `rule.require.hermetic-subdomains` · `rule.require.root-facts-across-durable-boundaries`

walk: service · copy → ref · no leak beyond the copy itself

## 👎 bad

a surf school. svc-rentals auto-renews a board rental on the surfer's card.

```ts
class RentalAutoRenew { surfer; amount; paymentMethod: { brand, last4, exp, vendorId } }
```

svc-rentals now keeps the payer's card details: svc-payments' secret, copied out.

## 👍 good

```ts
class RentalAutoRenew { surfer; amount; paymentMethod: RefByUnique<PaymentMethod> }
// to charge: svcPayments resolves the ref
```

proof: svc-rentals must say which card to charge; a ref is the smallest fact that names it. the
card's details never leave svc-payments.

## .seen in

a service stored a payment vendor's payment-method details inside its own auto-reload record; it
now keeps a ref that the payments service resolves.

---

written by human + beaver 🦫

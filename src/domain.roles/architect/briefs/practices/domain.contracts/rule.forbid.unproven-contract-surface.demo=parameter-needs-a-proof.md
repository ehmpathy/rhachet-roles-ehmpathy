# demo.contract-surface case=8 — a parameter needs a proof

law: `rule.forbid.unproven-contract-surface` (function grain) · upstream: `rule.forbid.shallow-contracts`

walk: function · read · out-leak

## 👎 bad

```ts
getOneRentalPrice({ rental, lookbackDays: 7, marginBasisPoints: 1500, fallbackToPrior: true })
```

every caller now knows the model's mechanics, and the model can never drop its lookback or its
margin knob without a change at every call site.

## 👍 good

```ts
getOneRentalPrice({ rental })
```

proof: the caller needs a price for a rental; the rental is the smallest input that names it. the
lookback, margin, and policy are the model's secrets.

## .seen in

a price call that took lookback, margin, and fallback parameters became a call that takes only the
item to price.

---

written by human + beaver 🦫

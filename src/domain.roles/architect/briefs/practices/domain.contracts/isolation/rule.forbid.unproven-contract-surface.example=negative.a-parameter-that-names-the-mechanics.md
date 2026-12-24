# rule.forbid.unproven-contract-surface.example=negative.a-parameter-that-names-the-mechanics

invented, at a surf school. grain: one operation · way: read · leak: out.

## .the case

```ts
getOneRentalPrice({ rental, lookbackDays: 7, marginBasisPoints: 1500, fallbackToPrior: true })
```

## .why it breaks the rule

- every caller now knows how the price is computed: its lookback, its margin, its fallback
- the operation can never drop its lookback or its margin knob without a change at every call site
- no caller needs any of the three; each is a parameter with no proof

## .see also

- `rule.forbid.unproven-contract-surface` — the same release: the proof is the caller in the code
- `rule.forbid.unproven-contract-surface.example=positive.a-parameter-that-names-what-the-caller-wants.md`
- `rule.forbid.shallow-contracts` (domain.abstractions) — a knob every caller sets alike

# rule.forbid.unproven-contract-surface.example=positive.a-parameter-that-names-what-the-caller-wants

invented, at a surf school. grain: one operation · way: read · leak: none.

## .the case

```ts
getOneRentalPrice({ rental })
```

## .the proof

the caller needs a price for a rental. the rental is the smallest input that names it. the lookback, the margin, and the fallback policy are secrets of the operation, free to change with no call site touched.

## .see also

- `rule.forbid.unproven-contract-surface`
- `rule.forbid.unproven-contract-surface.example=negative.a-parameter-that-names-the-mechanics.md`

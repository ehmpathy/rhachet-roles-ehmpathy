# rule.prefer.expected-detected

## .what

when a transformer or operation compares an **observed reality** against a **desired reality**, the two values should carry paired vocabulary:

- `expected` — the value we want / declared / intend
- `detected` — the value actually found / observed in the world

## .why

- the pair reads as a natural opposition (expected-vs-detected) that maps onto the compare's intent: "did reality match what we wanted?"
- avoids ad-hoc drift across sites: extant/desired, found/wanted, actual/target, current/intended all express the same concept with different words
- consistent names let a reader grok any such compare instantly, and let autocomplete surface the pair together

## .example

from `ehmpathy/declastruct-aws`, an ownership-classification transformer compares the exid tag AWS reports against the exid the declaration wants:

```ts
export const getResourceOwnershipVerdict = (input: {
  exidDetected: string | null | undefined; // what AWS reports on the extant resource
  exidExpected: string;                     // what our declaration wants
}): 'unowned' | 'ours' | 'foreign' => { ... };
```

## .scope

applies when a value pair expresses "desired reality vs observed reality" in a compare — transformers, reconcilers, drift detectors, verify steps.

does NOT force the vocabulary on unrelated before/after or input/output pairs, nor on the clock pair `occurredAt` / `observedAt` or a `[noun][status]` suffix (`userFound`, `ownerCurrent`) — the carve-outs in `rule.forbid.mixed-synonym-families`.

## .enforcement

- a compare side named with a forbidden family member (found, wanted, actual, target, current, intended, predicted, estimate, …) = **blocker**, owned by `rule.forbid.mixed-synonym-families`, which makes this the only pair
- a desired-vs-observed compare that names its sides with no family member at all (`a` / `b`, `left` / `right`) instead of `expected` / `detected` = **nitpick** (prefer)

## .see also

- `rule.forbid.mixed-synonym-families` — the family table that makes this pair the only pair, at blocker
- `rule.require.symmetric-qualifier-sets` — each `…Expected` op has a `…Detected` twin

- `rule.prefer.symmetric-term-pairs` — the general symmetric-pair principle this specializes
- `rule.require.ubiqlang` — one canonical word per concept
- `ref.reviewer.dont-bikeshed-terms` — do not force a contrived pair over a natural domain word

# rule.forbid.internal-mechanics-in-cross-service-contracts.example=positive.the-swell-for-a-day-as-a-domain-answer

invented, at a surf school. grain: service · way: read · leak: none.

## .the case

svc-lessons bills a swell surcharge, and must delay the final bill until the day's swell height is settled.

```ts
// svc-wave-reports, for svc-lessons
getOneSwellForDay({ station, day })
  → { height: number, asOf: IsoTimeStamp, /* + the owner's conclusion on whether this height can still change */ }

// svc-lessons: delay the final bill until that conclusion says the height is settled
```

the buoy feed, its gaps, and how they bear on the height stay inside svc-wave-reports. a second swell source later answers the same question its own way.

## .the conclusion is the owner's fact

svc-wave-reports owns the rule that says whether a height can still change, so its conclusion crosses as a named status (`rule.forbid.derived-views-across-durable-boundaries`, `.scope`).

the dimension of that status is not walked here. it is not `isFinal: boolean`, a flag on a durable boundary, and not `finality: 'PROVISIONAL' | 'FINAL'`, a dimension named after its own value. what varies, and why, is read from the territory first: buoy report lag, a gap in the replica, a revision by the weather office after the fact (`rule.require.dimensions-walked-before-a-type-is-chosen`, domain.discovery).

## .see also

- `rule.forbid.internal-mechanics-in-cross-service-contracts`
- `rule.forbid.internal-mechanics-in-cross-service-contracts.example=negative.buoy-gap-hours-offered-to-a-peer.md`

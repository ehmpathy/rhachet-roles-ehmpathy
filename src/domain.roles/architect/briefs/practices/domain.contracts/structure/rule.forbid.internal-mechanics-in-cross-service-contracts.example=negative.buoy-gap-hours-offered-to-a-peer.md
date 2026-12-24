# rule.forbid.internal-mechanics-in-cross-service-contracts.example=negative.buoy-gap-hours-offered-to-a-peer

invented, at a surf school. grain: service · way: read · leak: out.

## .the case

svc-lessons bills a swell surcharge, and must delay the final bill until the day's swell height is settled. svc-wave-reports keeps a replica of buoy reports, with gaps.

```ts
// svc-wave-reports, for svc-lessons
getAllBuoyGapHours({ station, range }) → IsoTimeStamp[]

// svc-lessons
isDayDelayedByBuoyGap({ gapHours, cutoffTime })
```

## .why it breaks the rule

- svc-lessons must now know what a buoy is, and what a gap means for a swell height
- svc-wave-reports can no longer replace its feed or add a second source without a break in svc-lessons
- the question svc-lessons asks, "can this height still change?", has no name and no owner

## .see also

- `rule.forbid.internal-mechanics-in-cross-service-contracts`
- `rule.forbid.internal-mechanics-in-cross-service-contracts.example=positive.the-swell-for-a-day-as-a-domain-answer.md`

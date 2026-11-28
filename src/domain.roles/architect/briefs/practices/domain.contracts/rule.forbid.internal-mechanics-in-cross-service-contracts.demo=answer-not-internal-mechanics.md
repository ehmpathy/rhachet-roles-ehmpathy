# demo.contract-surface case=3 — the answer, not the internal mechanics

law: `rule.forbid.internal-mechanics-in-cross-service-contracts` ·
`rule.forbid.dimensions-named-after-an-ordinal`

walk: service · read · out-leak

## 👎 bad

a surf school. svc-lessons bills a swell surcharge, and must delay the final bill until the day's
swell height is settled. svc-wave-reports keeps a replica of buoy readings, with gaps.

```ts
// svc-wave-reports → svc-lessons
getAllBuoyGapHours({ station, range }) → IsoTimeStamp[]
// svc-lessons: isDayDelayedByBuoyGap(gapHours, cutoffTime)
```

svc-lessons must now know what a buoy is and what a gap means for a swell height (an out-leak).

## 👍 good

```ts
getOneSwellForDay({ station, day }) → { height: number, asOf: IsoTimeStamp, /* + the fact that tells whether this height can still change */ }
// svc-lessons: delay the final bill until that fact says the height is settled
```

proof: without it, svc-lessons cannot bill the surcharge. a second swell source later answers
the same question its own way. the buoy's gaps never cross.

⚠️ the completeness fact is **unwalked**: not `isFinal: boolean` (a flag on a contract), and not
`finality: 'PROVISIONAL' | 'FINAL'` (a dimension named after its own value). what varies, and why,
is still to be read from the territory: buoy report lag, a gap in our replica, revisions by the
weather office after the fact.

## .seen in

a spend service offered the gap dates of its vendor feed so a peer service could decide whether a
period's spend was final. the fix returns the amount with an as-of stamp and a completeness fact,
whose dimension stayed unwalked.

---

written by human + beaver 🦫

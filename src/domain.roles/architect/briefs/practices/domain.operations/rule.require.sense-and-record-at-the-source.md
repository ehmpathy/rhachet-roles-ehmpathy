# rule.require.sense-and-record-at-the-source

## .what

- a guard senses the quantity it bounds, in that quantity's own unit
- a ledger records the event that moves the resource, not a translation of it (a price × a count)
- prices, units, and amounts shown to a buyer are views over the recorded event

## .the tell

a compensator for lag: an estimator or cache that bridges the gap between what you measure and what
you control. it proves you measure a proxy. measure the cause, and delete the compensator.

## .the measured case

surf school: an overbook guard bounds instructor-hours but reads booked lessons × hours per lesson;
no-shows and overruns open a gap it patches with a forecast. read the hours.

the proxy compounds: the forecast needs an estimate of hours per lesson, the estimate needs each
lesson's average length, and the average needs a cache to stay fast. three ops exist only to bridge
the proxy. a guard that reads the instructor-hours worked needs none of them.

## .enforcement

- a guard over a quantity, sensed in another unit = **blocker**
- a ledger debit in a translated unit, where the moved resource is measurable = **blocker**
- an estimator or cache that exists only to cover a lag between proxy and cause = **blocker**

## .see also

`define.invariant.boundary.carries-commitments-only` · `rule.forbid.derived-views-across-durable-boundaries`

---

written by human + beaver 🦫

# rule.require.risk-bearer-owns-the-estimate

## .what

whoever bears the gap between a promised price and the real cost owns the estimate that sets
the promise, and the guard that bounds the gap.

```
bears(gap)  ⟹  owns(estimate) ∧ owns(guard on the gap)
```

## .why

- **the bearer pays for a bad estimate.** an estimate owned by anyone else is set by someone who
  loses naught when it is wrong
- **a cap turns accuracy into margin.** once the customer never pays above the promise, every unit
  of cost above it comes out of the bearer's margin
- **the guard watches the bearer's exposure, not a proxy.** the right guard compares real cost to
  the promise, per unit sold; a guard on spend against balance watches the wrong risk

## .what it requires of a design

1. name the bearer of each gap in the deal sentence, in the customer's words (`rule.require.domain-objects-stated-in-the-deal`)
2. home the estimate in the bearer's own component
3. recompute the estimate from the newest real cost, so later sales track drift
4. guard the gap per unit: an alarm at a declared overrun, a halt at a larger one
5. measure the gap the bearer absorbed, per period, so the estimate's error is visible

## .example

surf school: a lesson's posted price is a promise; the school bears a lesson that runs long. so the
school sets the posted price from its newest real cost per lesson, alarms when a week's cost per
lesson runs 25% over posted, halts new bookings at 50% over until it finds the cause, and reports
each week what it absorbed.

## .enforcement

- a gap with no named bearer = **blocker**
- an estimate homed outside the bearer = **blocker**
- a capped price with no guard on cost per unit against the promise = **blocker**
- no measure of the gap the bearer absorbed = **nitpick**

## .see also

- `define.deriver-and-officiator` — who computes the estimate, who stamps the promise
- `rule.require.domain-objects-stated-in-the-deal` (domain.objects) — the deal sentence where the bearer is named

## .note

this rule rests on one kind of deal: a capped price whose overrun the seller absorbs. a second kind (a fixed quote on labor, a flat fee on a metered resource) would confirm its reach, or bound it.

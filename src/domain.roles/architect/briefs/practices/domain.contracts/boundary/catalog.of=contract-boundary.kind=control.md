# catalog.of=contract-boundary.kind=control

## .what

the **control boundary** is the line between what we control (intra-org: our services, our
databases, our code) and what we do not (extra-org: vendors, partners, the world). every
dependency sits on one side, and the side decides the strategy. no other test is owed.

| side | we can | so the strategy is |
|---|---|---|
| intra-org (we control it) | fix it, scale it, alarm on it, change its contract | **cure at the source.** read the owner; fail fast on its failure; fix the owner. never decide from a copy, never decide on stale, cached, fallback, or bypass data. a bounded retry of a transient fault (`rule.require.retry-with-backoff`) or a requeue that waits on the owner's fact (`rule.require.async-tasks`) is no tolerance: each waits for the true answer |
| extra-org (we do not) | only call it, and choose whether to keep its data | **buffer at the boundary.** mirror it (a cache), retry with backoff, cast its words to ours at the edge |

## .why this is the root

one axis, misread, yields every defect of this family:

| the defect | the misread |
|---|---|
| a persisted copy of svc-payments' board lease in svc-lessons | an intra-org owner buffered as if it were a vendor |
| a cached-read fallback offered as its fix | the same buffer, smaller |
| a stale rental price served when svc-rentals is down | the same |
| a lock bypass on a mutex fault | tolerance of our own guard's failure |
| "svc-rentals down for a day → no surfer is paused" | a goal to tolerate ourselves |
| "mirror as a backup in case we cut ties" | the extra-org side right, its purpose wrong: a mirror is a cache |

every intra-org owner is ours to repair, so a component never guards against a peer of its own org. a copy of every table, five times over, is the absurd end of that road.

## .two honest reads of an intra-org owner

a reaction to a past event acts on the event's payload: the consumer keeps the fields it acts on,
read-only, fed by the owner's facts, and it never writes them. a decision on the current state of
another service's resource reads the owner at that moment (this rule). both stand: the first
reacts to what happened, the second decides on what is true now. a decision never rests on the
event-fed copy; it asks the owner.

## .the test

before any design that handles a dependency's failure, or keeps its data: which side of the
control boundary is it on? intra-org → cure at the source. extra-org → buffer at the boundary.

## .what the control boundary is not

- not the release boundary: that asks whether the two sides release together (`catalog.of=contract-boundary.kind=release`). our own app is intra-org, and still released apart
- not the auth boundary: that asks whether the caller is already proven (`catalog.of=contract-boundary.kind=auth`). our own app is intra-org, and still across it

`catalog.of=contract-boundary._` sets the three side by side.

## .see also

- `catalog.of=contract-boundary._` — the three boundaries a contract may cross
- `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner)
- `rule.forbid.workarounds-for-intra-org-outages` (domain.objects/owner)
- `rule.forbid.guards-that-open-on-their-own-failure` (domain.objects/owner)
- `rule.require.read-the-owner-at-decision-time` (domain.objects/owner)
- `rule.require.solve-at-cause` (architect): the same law, for one defect
- `rule.require.one-writer-per-resource` · `rule.forbid.multiple-writers-per-resource` (domain.events): the event-fed, read-only copy
- `rule.require.retry-with-backoff` · `rule.require.async-tasks` (domain.transactions): the waits an intra-org call may still make

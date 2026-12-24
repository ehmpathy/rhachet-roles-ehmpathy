# F60 · an event-fed copy reads the payload; an entity of the handler's own reads the owner

## .the fork

the commander settled that the output of an event handler decides what it reads: another event → the payload; an update to an entity → the latest, from the owner (seed S25).

the house also lets a peer keep a read-only copy of the owner's fields, fed by the owner's facts, by key and version (`rule.forbid.order-dependent-consumers`, `define.control-boundary`, `rule.forbid.derived-views-across-durable-boundaries` `.scope`). that copy is an entity set from a payload.

- **A**: every entity update reads the owner; the event-fed copy is no longer allowed, or is fed by a read per fact
- **B**: the axis is whose entity it is. a copy of the publisher's own fields is fed from the payload; an entity of the handler's own, whose new value rests on what is true now, reads the owner

## .taken: B

it keeps both the commander's verdict and three extant rules whole, and the copy was never decided from in either read. A would overturn the version-guarded consumer that `rule.forbid.order-dependent-consumers` requires.

## .rework: clean

one table line and one sentence in `rule.forbid.thin-notifications.md`, one clause in its `.md.min`.

## .confidence: 75%

the commander's words were "to update an entity, you must get the latest". B reads "an entity" as the handler's own. the commander has not been asked whether the event-fed copy was meant to be covered.

## .where

`src/domain.roles/architect/briefs/practices/domain.events/rule.forbid.thin-notifications.md`, `.not a callback`

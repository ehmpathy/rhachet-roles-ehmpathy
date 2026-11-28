# rule.forbid.state-stamps-that-restate-events

## .what

an entity never carries a stamp (`paidAt`, `settledAt`, `completedAt`, `sentAt`, `confirmedAt`)
for a moment that an event record already proves. when a record that cites the entity says the
event happened, the stage of the entity is read from that record, never stored beside it.

## .why

- **one fact, one home.** the record of the payment says the payment landed; a `paidAt` on the
  order says it again. after a partial failure the two disagree, and no rule says which one wins
- **the stamp is the cheap place to put it.** a branch needs "is it done?", and the entity in hand
  is the nearest field. that is a reader-shaped field (`rule.forbid.domain-objects-shaped-by-their-readers`)
  in the shape of a timestamp
- **it passes the deal test.** "the card gets the refund" is in the deal, so a `settledAt` reads as
  a fact of the deal. the deal test asks whether a fact belongs; this rule asks where it lives

## .the test

for each stamp on an entity: is there an event record (a ledger record, a version, a webhook fact)
that cites this entity and proves the same moment? yes → delete the stamp; derive the stage from
the record. no → the stamp is the event itself, and it stays.

## .example

surf school. a pack refund: 👎 `PackRefund { amount, askedAt, settledAt }` beside a ledger
`refund` record that cites the ask. 👍 `PackRefund { amount, askedAt }`; settled = every part the
ask owes has a ledger `refund` record that cites it.

## .the measured case

a pack refund ask gained `settledAt` so the pause check had a field to read, while each ledger
`refund` record already cited the ask. the stamp was written into the repair instructions one round
after a stored pause record was cut for the same reason. a reviewer caught it.

## .enforcement

- a stamp on an entity that an event record which cites it already proves = **blocker**
- a stage read from a stamp where the event record is the source = **blocker**

## .see also

- `rule.forbid.split-source-of-truth` — the parent
- `rule.forbid.mechanism-shaped-domain-objects` — the same defect as a whole object
- `philosophy.events-are-facts` — events are facts; states are folded from them

---

written by human + beaver 🦫

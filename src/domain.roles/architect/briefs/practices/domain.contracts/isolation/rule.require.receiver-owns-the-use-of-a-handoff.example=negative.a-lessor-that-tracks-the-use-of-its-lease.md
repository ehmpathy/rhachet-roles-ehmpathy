# rule.require.receiver-owns-the-use-of-a-handoff.example=negative.a-lessor-that-tracks-the-use-of-its-lease

invented, at a surf school.

## .the case

the school leases a block of 20 board-hours to its rental shack for the weekend.

- the shack reports each rental to the school
- the school's lease record carries `hoursUsed`
- the school computes the shack's margin on each rental

## .why it breaks the rule

- a field on the giver's side, `hoursUsed`, moves while the handoff is live: the school carries the shack's internals
- a lessor that tracks use has not handed over. it keeps a remote ledger of the lessee, and every change to how the shack works ripples back
- the report runs one way, shack → school, and still carries use. call direction is no defense (`rule.always.ask-whether-before-who`, isolation)

## .see also

- `rule.require.receiver-owns-the-use-of-a-handoff`
- `rule.require.receiver-owns-the-use-of-a-handoff.example=positive.a-lease-of-board-hours-granted-and-returned.md`
- `rule.forbid.aggregate-fields-on-commitments` (domain.objects/shape) — a lease is a commitment; no total of its draws rides on it

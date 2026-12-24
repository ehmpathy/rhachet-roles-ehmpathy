# rule.forbid.consumer-shaped-contracts

## .what

a producer never implements a consumer's algorithm behind a contract. a contract whose
parameters, filters, or result shape make sense to only one caller is that caller's insides,
moved into a component that does not own them.

this is the **in-leak**: the twin of `rule.forbid.internal-mechanics-in-cross-service-contracts`
(the out-leak). the out-leak pushes the producer's mechanics to the consumer; the in-leak pulls
the consumer's mechanics into the producer.

## .why it hides

it looks like service: "we'll compute it for you". but now:

- the producer must change whenever the consumer's algorithm changes
- the consumer cannot change its algorithm alone
- one secret is split across two components and a wire
- the contract composes into exactly one flow, and blocks the redesign of that flow

## .the tell

> **would a second, unrelated consumer ever call this with these parameters?**

no → the contract is consumer-shaped.

| 👎 consumer-shaped | 👍 a domain answer the consumer composes itself |
|---|---|
| `getAllCohortMembers({ in: { service }, except: { surfer } })` in svc-surfers | no new contract: svc-lessons reads the surfer's lesson credit, a read the contract already carries; the cohort planner groups and filters its own surfers inside svc-lessons |
| `getAllRentalsToDrawFromCredit({ surfer, sinceLastCron })` in svc-rentals | the consumer reads the rentals it needs by its own cursor, or the producer emits a rental-opened event |
| `getOneBillDelayReason({ surfer, cutover })` in svc-wavereports | `getOneSwellForDay → { height, asOf, + whether it can still change }`; the invoice service decides its own delay |

## .enforcement

- a cross-boundary contract with a parameter only one caller understands (`except`, a cursor of
  the caller's cron, a filter that encodes the caller's policy) = **blocker**
- a producer operation whose name or doc names its one caller's purpose = **blocker**

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md` — the two directions of a leak
- `rule.forbid.internal-mechanics-in-cross-service-contracts` — the out-leak
- `rule.forbid.unproven-contract-surface`
- `rule.require.membership-derived-from-the-commitment`
- `rule.forbid.shallow-contracts` (domain.abstractions): an option nearly every caller sets alike; this rule bans the opposite, an option only one caller understands
- `rule.require.consumer-decides` (domain.events): the consumer applies its own policy
- examples: `rule.forbid.consumer-shaped-contracts.example=negative.a-member-list-shaped-for-one-planner.md` · `rule.forbid.consumer-shaped-contracts.example=negative.a-role-flag-in-place-of-the-commitment.md` · `rule.forbid.consumer-shaped-contracts.example=positive.membership-read-from-the-commitment.md`

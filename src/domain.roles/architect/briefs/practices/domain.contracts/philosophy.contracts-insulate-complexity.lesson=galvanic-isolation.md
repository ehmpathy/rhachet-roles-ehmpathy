# philosophy.contracts-insulate-complexity.lesson=galvanic-isolation

## .the physical fact

galvanic isolation permits "no direct conduction path" between two circuits, yet "energy or information can still be exchanged" by another medium: light in an optocoupler, a magnetic field in a transformer. it is used where two circuits must communicate while their grounds sit at different potentials. with no shared ground, a fault or a noise on one side has no path to the other.

## .the lesson

this is the closest physical twin of a contract. a blanket stops all flow; a contract must pass one chosen flow and stop the rest.

| the circuit | the contract |
|---|---|
| each side keeps its own ground | each side keeps its own terms, its own storage, its own mechanics |
| the signal changes medium at the barrier | the fact is translated at the boundary, into the receiver's own words |
| no conductor spans the gap | no shared table, no shared type from an internal module, no shared lock |
| a ground loop is broken | neither side's internal change can circulate through the other |

what crosses is information alone. the producer's "ground", the reference against which its own values make sense, stays home.

## .an illustration (surf school, invented)

the board shed exposes `boardStatus: 3`, its own code for "out for repair". lessons must now know the shed's code table, and breaks when the shed renumbers it.

the shed exposes `boardStatus: 'IN_REPAIR'` instead. the fact reads the same on both sides, and the code table never leaves the shed.

## .the rules that already enforce it

| rule | its part |
|---|---|
| `rule.forbid.internal-mechanics-in-cross-service-contracts` | the producer's mechanics do not cross |
| `rule.require.root-facts-across-durable-boundaries` | what crosses is a fact that stands without the producer's context |
| `rule.forbid.consumer-shaped-contracts` | the producer's contract does not take on the consumer's ground either |
| `rule.require.receiver-owns-the-use-of-a-handoff` | how a side uses what it got stays on that side; only commitments cross |
| `rule.forbid.scattered-parse` | translation happens once, at the barrier |
| `rule.forbid.writes-into-a-peer-domain` · `rule.forbid.locks-across-release-boundaries` | no conductor spans the gap |
| `rule.forbid.pii-egress` | a concept crosses in place of the raw value |

## .what the metaphor adds

- **a test for a root fact.** a value that needs the producer's ground to be read (an internal status code, a record version, an offset into its own log) is not isolated. a fact that reads the same on either ground is
- **isolation is symmetric.** the barrier protects the producer from the consumer as much as the reverse. a contract shaped to one consumer has tied the two grounds together from the other side

## .where it parts

an optocoupler passes a signal one way. a contract often carries a request and a reply. treat each direction as its own barrier, with its own translation.

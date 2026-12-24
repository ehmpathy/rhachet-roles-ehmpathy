# philosophy.contracts-insulate-complexity.lesson=thermal-bridge

## .the physical fact

a thermal bridge is a part with higher conductivity than the wall around it: a steel stud, a balcony slab, a window frame. heat takes it as the path of least resistance, and the result is "an overall reduction in thermal resistance" of the whole wall. the insulation beside it is as good as ever, and matters less.

## .the lesson

a contract is judged by its weakest path, never by its average. one side path between two components defeats a contract that is sound everywhere else:

| the bridge | how it conducts |
|---|---|
| a read of a peer's table or dao | the peer's storage shape is now a contract no one declared |
| a deep import past a subdomain's export | every internal file is now surface |
| a lock key, a cache key, or a queue two services share | one side's change stalls the other |
| a type imported from a peer's internals | a rename inside the peer breaks the caller |
| a copy of a peer's rule, kept in step by hand | two homes for one invariant |

the bridge is also where the damage shows first. in a wall, the bridge is the cold spot where water condenses. in a system, the side path is where the incident starts.

## .an illustration (surf school, invented)

lessons and payments talk through a well-drawn `refundPayment` endpoint. one report in lessons reads the payments table directly, to show totals. payments can no longer change that table without a break in lessons, and the careful endpoint protects no part of it.

## .the rules that already enforce it

| rule | the bridge it removes |
|---|---|
| `rule.require.hermetic-subdomains` | the deep import |
| `rule.forbid.writes-into-a-peer-domain` · `rule.forbid.command-messages` | the write around the owner |
| `rule.forbid.multiplicative-composition` | the read of a peer's internals |
| `rule.forbid.persistence-reached-by-a-second-owner` | the read or write of a peer's persistence, in place |
| `rule.forbid.locks-across-release-boundaries` | the shared lock |
| `rule.forbid.mirrors-of-intra-org-resources` | the copy kept in step |
| `rule.forbid.misplaced-operations` | the import from a peer's leaf |

## .what the metaphor adds

- **one name for the class.** each rule above bans one bridge. the question that covers them all: *is there a path between these two components that does not pass through the contract?*
- **effort on the wall is wasted while a bridge stands.** tighten the contract after the side paths are closed, not before
- **look where it is cold.** the place two components break together is the place to search for a bridge

## .where it parts

a builder cannot remove every bridge: a wall needs studs. a system can. no load in software requires a path around a contract; where one seems to, the boundary sits in the wrong place.

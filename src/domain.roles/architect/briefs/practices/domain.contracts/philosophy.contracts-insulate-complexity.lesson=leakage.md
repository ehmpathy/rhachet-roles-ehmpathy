# philosophy.contracts-insulate-complexity.lesson=leakage

## .the physical fact

no perfect insulator exists. a small current always flows across a boundary "normally viewed as" closed. engineers do not deny the leak: they measure it, bound it, and watch its trend to judge the health of the insulator.

## .the lesson

every contract leaks. a caller can observe more than the contract declares: the order of a list, the text of an error, a default, how long a call takes. what a caller can observe, a caller will lean on (hyrum's law).

so the question is never "does this contract leak?" it is "which leaks have we found, and which have we ruled out of the promise?"

## .an illustration (surf school, invented)

lessons refuses a reservation with the error text "slot 14 is full". no one promised that text. the mobile app reads the number out of it, to suggest another slot. lessons rewords the error, and the app breaks.

found in an audit, the leak costs one line: an exclusion ("error text is not promised"), or a declared `slot` ref on the error. found by the app's break, it costs an incident.

## .the rules that already enforce it

| rule | its part |
|---|---|
| `define.constraint.kind=guarantee` | a guarantee lists its exclusions: what a consumer may observe and must not lean on |
| `rule.forbid.leaky-abstractions` | the producer does not let its internals show through |
| `rule.forbid.multiplicative-composition` | the caller does not lean on behavior no one declared |
| `rule.forbid.unproven-contract-surface` | what has no proof of need does not cross at all, so it cannot leak |
| `howto.audit-a-contract-surface` | the measurement: walk the surface and find what crosses |

## .what the metaphor adds

- **a leak is a quantity, not a verdict.** an audit that finds a leak has done its job. the response is to bound it (declare the exclusion) or close it, never to call the contract broken
- **the trend matters more than the level.** a boundary whose exclusion list grows each quarter is one whose isolation is in decline

## .where it parts

a leakage current flows whether or not any load draws on it. a contract's leak costs zero until a caller leans on it. so the cheap cure exists for contracts alone: find the leak before a caller does.

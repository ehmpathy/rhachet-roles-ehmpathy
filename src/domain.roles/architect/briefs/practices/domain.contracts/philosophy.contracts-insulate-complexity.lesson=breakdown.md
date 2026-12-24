# philosophy.contracts-insulate-complexity.lesson=breakdown

## .the physical fact

every insulator turns conductor past a threshold: its breakdown voltage. the threshold is not a trait of the material alone; it depends on the shape of the part. so each part is stamped with the voltage it withstands, and a circuit is designed to stay under it.

## .the lesson

a contract isolates only up to a load. past it (a payload too large, a rate too high, a value out of range) the producer's limits become the caller's problem: a timeout, a partial result, a throttle from a supplier three layers down. at that moment the contract conducts the very complexity it was there to stop.

two duties follow:

1. **declare the rated load.** a limit a caller can reach is part of the contract
2. **fail loud at the limit.** the breach surfaces at the boundary, as the producer's own named error. it never passes through as a supplier's raw fault

## .an illustration (surf school, invented)

`getAllOpenSlots` serves one day at a time with ease. a partner site asks for a whole season in one call. the shed's database times out, and the partner receives the database driver's raw "connection terminated". the contract conducted the shed's limit straight to the caller.

the cure: declare a range of at most 31 days, and refuse a wider one with a `ConstraintError` that names the limit and the fix (ask month by month).

## .the rules that already enforce it

| rule | its part |
|---|---|
| `rule.require.failfast` · `rule.require.failloud` (mechanic) | duty 2: a breach is a `ConstraintError` with the fix named |
| `rule.forbid.leaky-abstractions` | a supplier's raw fault does not cross as the contract's error |
| `rule.forbid.illegal-values-constructible` | a value out of range cannot be built, so it cannot be sent |
| `define.constraint.kind=guarantee` | the frame in which a limit is declared |

## .the gap

duty 1 has no rule of its own. `rule.require.declared-limits-on-contracts` (in `guarantee/`) fills it.

## .where it parts

a punctured ceramic insulator is destroyed. a contract that refuses a load is intact for the next call. so refusal is cheap for a contract, and there is no reason to let the load through "this once".

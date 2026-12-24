# rule.require.declared-limits-on-contracts

## .what

a contract declares each limit a caller can reach: the largest payload, the highest rate, the range of each value, the longest wait. past a limit, the contract refuses with its own named error.

owed from the severity "our own service" up (`catalog.of=contract-boundary.kind=release`, boundary). within the same release, a limit in the type is enough: the caller is there to read.

## .why

- a limit exists whether or not it is declared. undeclared, a caller finds it in production, as a timeout or as a supplier's raw fault from layers below
- a limit that passes through is a leak: the caller now handles the producer's mechanics
- a declared limit lets the caller design under it, as a circuit is designed under the rated voltage of its insulators

## .the test

*for each input, what is the largest, fastest, or longest a caller may send, and what does the contract say back past that?* no answer → the limit is implicit.

## .how

- declare the limit where the contract is declared: in the type (a bounded list, a closed range), or in the guarantee's entry
- enforce it at the boundary, before any work: a parse that refuses
- refuse with a `ConstraintError` that names the limit and the fix (send fewer, page, retry after)
- never forward a supplier's limit error as the contract's own

## .enforcement

- a limit a caller can reach, with no declaration = **nitpick**
- a breach that surfaces as a supplier's raw fault or a timeout = **blocker**

## .note

drawn from `philosophy.contracts-insulate-complexity.lesson=breakdown`. no found case is recorded beside it; add one as `.example=negative.<slug>.md` when a real breach is met.

## .see also

- `catalog.of=contract-guarantee-part._` — the limits, among the seven parts of a guarantee
- `define.backcompat` — a limit made tighter is a break
- `philosophy.contracts-insulate-complexity.lesson=breakdown` (domain.contracts) — a rated load; fail loud past it
- `define.constraint.kind=guarantee` (domain.constraints) — where a limit is itemized
- `rule.forbid.illegal-values-constructible` — the structural form, for a value's range
- `rule.require.failloud` (mechanic) — the refusal's shape

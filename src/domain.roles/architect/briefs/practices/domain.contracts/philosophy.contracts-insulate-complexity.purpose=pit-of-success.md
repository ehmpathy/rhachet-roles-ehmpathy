# philosophy.contracts-insulate-complexity.purpose=pit-of-success

## .the stance

a contract exists to make the wrong call hard to write. every option, flag, and escape hatch that crosses is rope: a caller can use it well, and a caller can hang by it. insulate, so the only moves left are correct ones.

## .why

- a caller follows the path of least resistance. if the easy call is the correct call, correctness costs no vigilance
- an invariant survives only where no path reaches its break. each extra parameter is one more path
- power the caller does not need is risk the caller did not ask for: the `skipValidation` flag, the raw status setter, the dao behind the operation
- a mistake that cannot be expressed needs no error message, no test, and no review comment (`rule.prefer.prevent-over-correct`)

## .the test

*what is the worst call a hurried caller can write against this contract, and does it compile?* if it does, the contract handed over rope.

## .what it asks of a contract

- closed sets in place of free text; a type that cannot express the illegal value
- the operation, never the parts: `setLessonCanceled`, never a status setter plus a refund call the caller must remember
- safe by default; the destructive move takes a deliberate, named step
- no bypass: no flag that turns off a check, no second write path around the owner

## .the rules that enforce it

`rule.forbid.illegal-values-constructible` · `rule.forbid.scattered-invariant-guards` · `rule.forbid.boolean-flags-on-durable-boundaries` · `rule.forbid.command-messages` (no dao access across a contract) · `rule.require.safe-by-default` (ergonomist) · `rule.require.pitofsuccess` (mechanic)

## .its bound

rope is removed, never trust. a caller with a real need the contract does not serve gets a new, named operation that keeps the invariant, never a hatch.

## .see also

- `philosophy.contracts-insulate-complexity` — the catalog of the three purposes
- `philosophy.contracts-insulate-complexity.lesson=breakdown` — the refusal at the limit

# rule.require.structural-idempotency

## .what

every domain operation is idempotent by its shape, so that no path through it can stack an effect on a re-run. structural idempotency is the objective; declarative convergence is the means (`define.structural-idempotency`).

## .how

1. **name the end** — the input type admits a target (`status`, `count`, `price`), never a delta (`rule.require.declarative-convergence`)
2. **key on natural identity** — the write finds the one record it declares
3. **compare at the write** — a natural-key upsert, a unique constraint, or a write conditioned on a version; storage refuses the stack, not a check in code (`rule.forbid.check-then-write`)
4. **derive aggregates** — a total, count, or balance is derived from keyed records, never incremented
5. **wrap each remote resource** in a declastruct interface: get by unique key, set by findsert or upsert (`rule.prefer.declastruct`, mechanic)
6. **declare the act on the world** — a charge, an sms: one converger findserts a keyed record with a nullable ref to the vendor's side, returns when the ref is set, else takes the step and records the ref (`catalog.of=tactic.converger._`)

## .the test

1. replay the operation; reorder an older declaration after a newer one. the record equals the newest declaration, with no extra effect
2. delete every app-level dedupe check, flag, and "already ran" guard. the operation stays idempotent

a guard whose removal breaks idempotency marks an operation that is idempotent only operationally.

## .enforcement

- an operation idempotent only through a guard, where a structural rung would serve = **blocker**
- a remote resource mutated through a raw sdk call where a declastruct interface exists or could be built = **blocker**
- an irreducible act on the world with no keyed record before it = **blocker**
- no test that replays and reorders = **nitpick**

## .see also

- `define.structural-idempotency` — the objective, and the ladder rungs for idempotency
- `rule.forbid.operational-idempotency` — the forbid pole, with its cure
- `rule.require.declarative-convergence` — the means
- `rule.require.idempotent-operations` — the contract; this rule names the rung that keeps it
- `rule.forbid.scattered-invariant-guards` (domain.constraints) — why a guard in one caller fails the next
- `rule.prefer.declastruct` (mechanic) — the interface that makes a remote resource structurally idempotent

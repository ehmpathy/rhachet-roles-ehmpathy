# rule.require.declarative-convergence

## .what

every domain mutation declares the end it drives to, and converges on it. the input names the target (`status`, `count`, `price`), never a delta. where a later declaration can arrive first, the input also names the version it is as of.

the operation then compares the declared end with the extant record:

| the extant record is | the operation | it reports |
|---|---|---|
| already at the declared end | does naught | unchanged |
| older than the declaration | writes the end | written |
| newer than the declaration | skips it | stale |

## .why

- **idempotency is free** — a replay finds the end already reached; no dedupe table, flag, or key is needed
- **staleness is checkable** — the declaration carries its target and version, so a late or superseded one is detected and skipped, not applied
- **whole hazard classes vanish** — duplicate delivery, retry, replay, reorder, and concurrent calls each reduce to a re-run, and a re-run converges

## .how

1. **name the end** in the input, never a step (`rule.forbid.imperative-escalations`)
2. **key on the natural identity**, so the comparison finds the one record it declares
3. **carry the version** (`asOf`, `observedAt`, a revision) where order can break (`rule.require.latest-version-wins`)
4. **compare at the write** — a conditional upsert or optimistic lock enforces the version in storage, never a check in code before the write (`rule.forbid.check-then-write`)
5. **derive aggregates** — a total, a count, a balance is derived from keyed records, never incremented
6. **report the outcome** — written, unchanged, or stale — so a caller sees the convergence

## .the test

run the operation twice; then run an older declaration after a newer one. the record must equal the newest declaration every time, with no extra effect. prove it with a test that replays and reorders.

## .enforcement

- a mutation whose input names a step rather than an end = **blocker**
- a declaration applied in arrival order, with no version, where reorder can happen = **blocker**
- a version compared in code before the write rather than at it = **blocker**
- no test that replays and reorders the declaration = **nitpick**

## .see also

- `define.structural-idempotency` — the objective this rule is the means to
- `rule.require.structural-idempotency` — the objective as a rule; this rule says how to reach it
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` — why declared ends converge, with precedent
- `rule.forbid.imperative-escalations` — the shape this rule replaces
- `rule.require.idempotent-operations` — the contract a converged operation earns by shape
- `rule.require.fewer-paths-via-idempotency` — a converged operation runs unconditionally
- `rule.require.get-set-gen-verbs` (mechanic) — `set` / `gen` / `del` name ends
- `rule.prefer.declastruct` (mechanic) — declared structure, converged by get + set
- `rule.require.latest-version-wins` (domain.events) — the version guard a declaration carries
- `rule.prefer.converge-escalate` (mechanic) — the term pair this rule names

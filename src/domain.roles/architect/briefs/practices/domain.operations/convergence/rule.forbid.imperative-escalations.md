# rule.forbid.imperative-escalations

## .what

never shape a domain operation as a step applied to the current value — add, increment, append, toggle, send — where a declared end would serve. a step escalates: each replay applies it again, on top of the last. two retries of `addSeats(2)` add four seats; two deliveries of `sendReminder` send two emails.

## .why

- **every re-run is a defect** — duplicate delivery, retry after a timeout, replay after a crash, two calls at once: each stacks one more effect
- **staleness is invisible** — a step carries only a delta; it cannot tell whether it already ran, or whether a later change made it moot
- **the patch is adhoc** — idempotency, if any, comes from a dedupe table, an "already ran" flag, or a key, bolted onto each operation by hand. each is easy to forget and a new failure surface

## .smell

- a mutation verb that names a step: `add*`, `increment*`, `decrement*`, `append*`, `push*`, `toggle*`, `bump*`, `send*`
- an input that names a delta (`by`, `count` to add) rather than an end
- `x = x + n` against storage
- a dedupe table, an "already ran" flag, or a comment "make sure this only runs once", added to stop a double apply

## .cure — declare the end

| escalates | converges |
|---|---|
| `addSeats({ count: 2 })` | `setSeats({ count: 12 })` |
| `incrementBalance({ by })` | `genLedgerEntry({ entry: { exid, amount } })`; derive the balance |
| `toggleLessonCanceled()` | `setLessonStatus({ status: 'CANCELED' })` |
| `sendReminder({ lesson })` | `genReminderSent({ lesson, slot })`; the converger sends when the record's vendor ref is null, then records the ref |

an act on the world (a card charge, a sent sms) is declared through one converger: findsert its record, keyed, with a nullable ref to the vendor's side; return when the ref is set; else take the step and record the ref (`catalog.of=tactic.converger._`). never branch on whether this call made the record.

## .only a converger takes the step, with no delay

some layer must turn a declared end into a step: a vendor api takes `create`, a socket takes bytes. that turn is unavoidable; its place and its moment are not.

- **in a converger** — the one operation per remote act that compares the declared end with what is (`define.converger`). a declastruct `set` is one: it picks create or update. every layer above it declares ends and passes them down
- **with no delay** — read the extant record, compute the step, and apply it in one call. a step deferred (a queued `create`, a saved diff, a plan approved yesterday) was computed against a record that may have moved; applied late, it escalates or clobbers

the precedent:

- [the core-and-shell pattern](https://functional-architecture.org/functional_core_imperative_shell/): every transformer sits in a big core; a thin imperative shell alone talks to the outside world
- [terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan): "other changes made to the target system in the meantime might cause the final effect of a configuration change to be different than what an earlier speculative plan indicated, so you should always re-check the final non-speculative plan …"

## .enforcement

- a domain operation that applies a step where a declared end would serve = **blocker**
- a step made safe only by an adhoc guard (an "already ran" flag, a dedupe check in code, a check-then-write) = **blocker**
- an act on the world with no keyed record declared before it = **blocker**
- a step chosen above its converger (a caller that computes `create` vs `update`, or a delta, for a layer below) = **blocker**
- a raw sdk communicator called from anywhere but its converger = **blocker**
- a computed step deferred and applied later, rather than recomputed against the extant record at the moment of the call = **blocker**

## .see also

- `define.structural-idempotency` — the objective: idempotency by shape; a step forfeits it
- `rule.forbid.operational-idempotency` — the guard a step needs, refused in its own right
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` — why declared ends converge and steps escalate, with precedent
- `rule.require.declarative-convergence` — the shape to reach for
- `rule.require.idempotent-operations` — the contract this rule makes free
- `rule.forbid.nonidempotent-mutations` (mechanic) — the verb vocabulary
- `rule.forbid.check-then-write` (domain.transactions) — the guard this rule refuses as a cure
- `rule.prefer.converge-escalate` (mechanic) — the term pair this rule names

# philosophy.declarative-converges-imperative-escalates

## .what

a domain operation either declares an end or applies a step.

- **declarative** — names the end: `setLessonStatus({ lesson, status: 'CANCELED' })`, `setSeats({ lesson, count: 12 })`
- **imperative** — names a step from the current value: `cancelLesson()` as a toggle, `addSeats({ count: 2 })`, `incrementBalance({ by: 'USD 50' })`, `sendReminder({ lesson })`

> declarative operations **converge**. imperative operations **escalate**.

- **converge** — each run drives toward the same declared end. a second run finds the end already reached and does naught
- **escalate** — each run applies its step again, on top of the last. two retries of `addSeats(2)` add four seats

## .why it matters

### 1. idempotency is free

a declarative operation compares the declared end with the extant record: equal → no-op; different → write the end. a replay is a no-op by shape, with no mechanism bolted on.

an imperative operation is idempotent only through an adhoc patch: a dedupe table, an "already ran" flag, an idempotency key, exactly-once delivery. each patch is per operation, easy to forget, and its own failure surface.

### 2. staleness is checkable

a declaration carries its target, and can carry the version it is as of. the operation can tell three cases apart:

| the extant record is | the operation |
|---|---|
| already at the declared end | does naught |
| older than the declaration | writes the end |
| newer than the declaration | skips it as stale; the world has moved on |

an imperative step carries only a delta. it cannot tell whether it already ran, or whether a later change has made it moot.

### 3. whole hazard classes vanish

each of these is a re-run or a reorder. a declaration absorbs every one; a step escalates on every one:

- duplicate delivery (at-least-once queues, webhooks)
- retry after a timeout whose first attempt succeeded
- replay after a crash midway
- out-of-order arrival
- two calls at once

## .the move

| imperative — escalates | declarative — converges |
|---|---|
| `addSeats({ count: 2 })` | `setSeats({ count: 12 })` |
| `incrementBalance({ by })` | `genLedgerEntry({ entry: { exid, amount } })`; the balance is derived from entries |
| `appendNote({ text })` | `setNote({ exid, text })` |
| `toggleLessonCanceled()` | `setLessonStatus({ status: 'CANCELED' })` |
| `attempts++` | one keyed record per attempt; the count is derived |
| `sendReminder({ lesson })` | `genReminderSent({ lesson, slot })`; the converger sends when the record's vendor ref is null, then records the ref |

## .where a step remains

an act on the world outside our storage — a card charge, a sent sms — lands in the vendor's storage. one converger keeps its identity in ours (`catalog.of=tactic.converger._`):

1. findsert the record of the act, keyed on its natural identity, with a nullable ref to the vendor's side (`genChargeAttempt({ invoice })`)
2. the ref is set: the act landed; return
3. the ref is null: take the step, then record the ref

a unique key and a ref keep the idempotency, so no replay escalates the act, and no crash between the record and the call drops it. what is left is a race between two calls, which a versioned write on the record removes.

## .where the step is taken

no system declares all the way down; some layer turns an end into a step. put it nearest the leaves — one converger per remote act, over a raw sdk communicator (`define.converger`) — and let it read, compute, and apply in one call. a step computed early and applied late was computed against a record that may have moved (`rule.forbid.imperative-escalations`).

## .precedent

each source below was found by search and read from its page; the passage quoted is the one the claim rests on.

| source | converge or contrast | the passage, and the point |
|---|---|---|
| [kubernetes api conventions](https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md) | converge | "the system's behavior is *level-based* rather than *edge-based* … fields in the specification should have declarative rather than imperative names and semantics." — the level is a declared end; an edge is a step |
| [cfengine](https://en.wikipedia.org/wiki/CFEngine) (burgess, [*computer immunology*](https://www.usenix.org/conference/lisa-98/computer-immunology), usenix lisa 1998) | converge | burgess "developed the notion of convergent operators, which remains a core of cfengine." — configuration as operations that drive a host toward policy |
| [couch & sun, *on the algebraic structure of convergence*](https://link.springer.com/chapter/10.1007/978-3-540-39671-0_4) (dsom 2003, lncs 2867; [pdf](https://www.cs.tufts.edu/~couch/publications/dsom-03.pdf)) | converge | "current self-… systems are built from 'convergent' actions that only make repairs when necessary"; the paper proposes a definition "in which a composition of convergent actions remains convergent." — converged operations compose |
| [shapiro, preguiça, baquero, zawirski, *conflict-free replicated data types*](https://link.springer.com/chapter/10.1007/978-3-642-24550-3_29) (sss 2011, lncs 6976, pp. 386–400); [summary](https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type) | converge | a merge of whole values "must be commutative, associative, and idempotent"; the operation-based variant instead needs "all operations … delivered to the other replicas without duplication." — whole values converge; operations escalate unless delivery is perfect |
| [rfc 9110 §9.2.2, idempotent methods](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) | converge | "a request method is considered 'idempotent' if the intended effect on the server of multiple identical requests with that method is the same as the effect for a single such request … PUT, DELETE, and safe request methods are idempotent." — `PUT` sends a declared representation; `POST` does not |
| [rfc 9110 §13.1.1, If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1) | converge | an entity tag "can be used as a validator in later conditional requests to prevent the 'lost update' problem." — a version on the declaration detects a stale one |
| [hellerstein & alvaro, the calm theorem](https://arxiv.org/abs/1901.01930) (cacm 2020) | converge | "the programs that have consistent, coordination-free distributed implementations are exactly the programs that can be expressed in monotonic logic." — a declared end compared by version is monotonic in the version |
| [terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan); `rule.prefer.declastruct` (mechanic) | converge | "the terraform plan command creates an execution plan, which lets you preview the changes that terraform plans to make to your infrastructure." — diff declared against extant, apply only the gap |
| [terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan), speculative plans | edge, no delay | "other changes made to the target system in the meantime might cause the final effect of a configuration change to be different than what an earlier speculative plan indicated." — a step computed early goes stale |
| [the core-and-shell pattern](https://functional-architecture.org/functional_core_imperative_shell/); [a google blog post on it](https://testing.googleblog.com/2025/10/simplify-your-code-functional-core.html) | edge | paraphrased from the page: every transformer sits in a big core; a thin imperative shell alone talks to the outside world. — the step lives only at the shell |
| [helland, *life beyond distributed transactions*](https://queue.acm.org/doi/10.1145/3012426.3025012) (acm queue 14(5), 2016; doi:10.1145/3012426.3025012) | converge | "to ensure idempotence … the recipient entity is typically designed to remember that the message has been processed." — the keyed record of an act, declared before it fires |
| [stripe, idempotent requests](https://docs.stripe.com/api/idempotent_requests) | converge | with an idempotency key, after a connection error "you can safely repeat the request." — the vendor's side of an act on the world, kept by its own key |
| append-only logs, ledgers | contrast | an append is a step by nature. **bound**: declare each entry by key (`genLedgerEntry`), so the append converges per entry; derive the total |

## .see also

- `define.structural-idempotency` — the objective this means serves: idempotency by shape, not by guard
- `rule.require.structural-idempotency` · `rule.forbid.operational-idempotency` — the pair that enforces the objective
- `rule.prefer.declastruct` (mechanic) — declared ends for every remote resource: infra and sdks alike
- `rule.require.declarative-convergence` — the shape every mutation takes
- `rule.forbid.imperative-escalations` — the shape to refuse, with its cure
- `rule.require.idempotent-operations` — idempotency is the effect; a declared end is the cause
- `rule.require.fewer-paths-via-idempotency` — a converged operation runs unconditionally
- `rule.require.get-set-gen-verbs` (mechanic) — `set` / `gen` / `del` name ends; `add` / `increment` / `append` name steps
- `rule.require.latest-version-wins` (domain.events) — the version a declaration carries to detect staleness
- `rule.forbid.check-then-write` (domain.transactions) — the comparison lives at the write, not in code before it
- `philosophy.domain-as-a-garden.[philosophy]` — converged operations are the atoms that recompose safely
- `rule.prefer.converge-escalate` (mechanic) — the term pair; `catalog.of=term-pair.term=converge` (mechanic) sets it apart from `converge` / `contrast`

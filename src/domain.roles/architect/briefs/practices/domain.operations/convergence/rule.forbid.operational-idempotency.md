# rule.forbid.operational-idempotency

## .what

never rest a domain operation's idempotency on a router where its shape could keep it. operational idempotency is a router at work: code checks "already done?" and sends the repeat around the work. the check covers only the paths that pass it; the next caller, retry path, or replay skips it, and the effect stacks. the shape is the floor; a guard on top of it stays welcome.

## .why

- **the next path skips it** — a dedupe check in one caller protects that caller alone (`rule.forbid.scattered-invariant-guards`)
- **it races** — an "already ran" read, then a write, lets two calls both pass (`rule.forbid.check-then-write`)
- **it cannot see staleness** — the check knows only whether a key was seen, not whether a later change made the request moot
- **it is per operation** — each check is written by hand, forgotten by the next author, and its own failure surface

## .smell

each smell is a router that keeps idempotency in place of the shape:

- a dedupe table or "processed ids" set, checked in code before a domain write
- `if (alreadyProcessed) return` · an "already ran" flag on a record
- an idempotency key checked in our own code for a write to our own storage
- a lock taken only to stop a double apply
- exactly-once delivery named as a requirement of the operation

## .cure — make it structural

| operational | structural |
|---|---|
| dedupe table, then `incrementSeats` | `setSeats({ count: 12 })` |
| "already sent" flag, then `sendReminder` | `genReminderSent({ lesson, slot })` keyed; the converger sends when the record's vendor ref is null, then records the ref |
| read version, compare in code, write | write conditioned on the version; storage refuses the stale one |
| raw `stripe.customers.create` behind a lookup | a declastruct `setCustomer({ findsert })` (`rule.prefer.declastruct`, mechanic) |

a dedupe table is not a unique key. the handled-message record of `pattern=idempotent-consumer` (domain.transactions) is a keyed record: the effect's own transaction inserts it, and a unique key on the message id refuses the repeat. storage keeps it — the abstraction rung, structural. a dedupe table is a set of seen ids that code checks before it writes — the router this rule forbids.

an act on the world keeps the caller declarative. a vendor's idempotency key covers a retry of one request, for a window; it is not a unique key, and it keeps no identity (`rule.forbid.idempotency-keys-as-unique-keys`). where the vendor tracks only the event (the typical path), our storage keeps the identity: a record unique on our key, with a nullable ref to the vendor's side, and one converger that findserts it, returns when the ref is set, else takes the step and records the ref (`catalog.of=tactic.converger._`). that is structural, via a unique key and a ref: its router reads the recorded outcome. a record written only after the step is not: two calls at once both take the step, and a crash leaves no trace of it (`rule.forbid.steps-before-their-record`).

## .guards are not routers

| | what it is for | what it does on a hit |
|---|---|---|
| **guard** | prevents an accident | refuses, and fails loud |
| **router** | logistical control: picks a path among intended ones | sends the flow down a branch |

operational idempotency is always a router: a guard fails loud, so a guard alone never makes a repeat benign.

the shape keeps the operation idempotent. a guard on top of it is welcome as an alarm: an assertion of what the shape already guarantees, which should never fire. when it fires, it fails loud (`rule.require.failfast`) — an accident surfaced, so the hole in the structure gets fixed sooner.

a guard never routes. one that returns early or skips silently on a repeat (`if (alreadyProcessed) return`) is a router in a guard's place: it makes the accident a normal path and hides it (`rule.forbid.failhide`). the operation's own convergence — the record already at its declared end, so no write — is the shape at work, neither guard nor router.

the test of the floor stays: delete the guard, and the operation is still idempotent (`rule.require.structural-idempotency`).

## .enforcement

- idempotency kept by a router (a check that skips the repeat), where a structural rung would serve = **blocker**
- a guard used as a router — a silent return or skip on a repeat = **blocker**
- a guard that fails loud on top of a structural rung = not a violation; keep it
- one check repeated across two or more callers = **blocker**
- a vendor idempotency key as the only dedupe, with no record behind it (the vendor's entity, read by unique key; or a keyed record of ours) = **blocker**
- an act on the world taken before our record of it exists = **blocker** (`rule.forbid.steps-before-their-record`)
- a router on the act's recorded outcome (a vendor ref on a unique-keyed record), in the one converger = not a violation; it is the pattern

## .see also

- `define.structural-idempotency` — the objective, and the ladder
- `define.operational.guard-vs-router` — the two constructs, as terms
- `define.structural-idempotency.demo.surf-school` — each case, in a lesson scheduler
- `rule.require.structural-idempotency` — the require pole
- `rule.forbid.imperative-escalations` — the shape that makes a check necessary
- `rule.forbid.scattered-invariant-guards` · `rule.forbid.check-then-write` — the guard hazards this rule names for idempotency

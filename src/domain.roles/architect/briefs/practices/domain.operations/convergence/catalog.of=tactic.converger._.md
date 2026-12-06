# catalog.of=tactic.converger._

the tactics of a converger (`define.converger`): the operation that compares a declared end with what is, and acts on the difference. each tactic is one move that enforces one facet of that compare. the less the supplier enforces, the more the converger enforces itself.

```
catalog.of=tactic.converger._.md                                      # this root
catalog.of=tactic.converger.facet=$facet.enforcer=$who.tactic=$t.md   # one member per tactic
catalog.of=tactic.converger._.example=$slug.md                        # one composition, shown in code
```

the rules a reviewer loads: `rule.require.structural-idempotency` · `rule.forbid.operational-idempotency` · `rule.forbid.imperative-escalations`.

## .the one shape under every converger

> read by the unique key. it exists: no step, or a step toward the declared end. it does not: take the step, and record it.

idempotency in that shape is structural: a unique key, and a recorded outcome.

## .the terms

| term | identifies | assigned by | uniqueness kept by | its part in a converger |
|---|---|---|---|---|
| **unique key** | one resource, by its natural identity (`static unique`) | the domain | whichever storage keeps the record | what the compare reads by |
| **exid** | one resource of ours, by the id it carries outside our storage | the caller | our storage: a unique key on our domain object | the unique key, when the record is ours |
| **idempotency key** | one request (an act with its payload), not a resource | us, built from the request | the supplier, for a window | lets the supplier exclude a repeat of that one request |
| **primary key** | one record, by a storage-assigned id | the storage, after the create | the storage | never the compare: unknown until the act lands |
| **ref** | the other side's record, by its primary key | recorded by us, after the act | none | the recorded outcome on our record: null says "not landed" |

the **supplier** is the system the step lands on: a vendor, a cloud, our own database behind a dao. it supplies when asked (`rule.prefer.term-supplier`, mechanic).

a **call** below is one run of the converger. two calls at once are two runs for one declared end: a webhook delivered twice, two workers on one task. the **step** is the one imperative act a call may take.

an exid is a unique key. an idempotency key names one request; it is never a unique key, and it keeps no resource unique (`rule.forbid.idempotency-keys-as-unique-keys`). a ref is how our record keeps the supplier's primary key.

## .the dimensions — facet × enforcer

- **facet** — one part of the compare, each an invariant
  - `identity` — one resource per unique key, so a second apply knows it
  - `record` — the record says what truly is: read before the step, true after it
  - `exclusion` — only one of two calls takes the step, while the record cannot yet show it
- **enforcer** — who keeps that invariant true
  - `supplier` — the system the step lands on already enforces it (native)
  - `converger` — the converger enforces it, through a record of its own beside the supplier (bolt-on)

| facet \ enforcer | supplier | converger |
|---|---|---|
| `identity` | `adopt-unique-key` — compare by the unique key the supplier keeps | `assign-exid` — the caller assigns an exid, unique in our storage |
| `record` | `get-from-supplier` — get the entity by its unique key; keep no record of ours | `set-own-record` — find our record by its exid; after the step, record the supplier's ref on it |
| `exclusion` | `exclude-via-idempotency-key` — pass a key built from the request; the supplier answers a repeat of that request with the first result. bound: a twin with another payload is not excluded | `exclude-via-record-status` — a guarded status on our record, under an optimistic lock · `exclude-via-mutex` — a short lock on the unique key, where the converger keeps no record; only where the supplier's read by that key is strongly consistent |

the walk was run against the tests of `howto.dimensional-decomposition` (domain.discovery):

- **disjoint** — each tactic sits in one cell
- **no filler cell** — each cell names a move the converger takes
- **independent** — each facet picks its enforcer alone: a converger may keep its own record, and still leave the exclusion to the supplier
- **the names** — why `enforcer=supplier|converger`, over four rivals: `howto.dimensional-decomposition.example=positive.axis-names-for-the-converger-walk`

`identity` and `record` cover every repeat that arrives after the outcome is recorded. `exclusion` covers the two windows where the record cannot yet show the step: two calls at once, and a retry after a crash between the step and the record.

one case sits between the enforcers of `identity`: a unique key we choose, which the supplier lets us search and does not enforce (a customer's email at a payments vendor). it is `adopt-unique-key` with no unique constraint behind it. its create owes `exclude-via-idempotency-key`, which excludes a repeat of one request and not a twin with another payload. `exclude-via-mutex` closes that window for calls that pass the converger; a record of ours closes it for every path.

## .the test — does the supplier track the entity, or only an event?

this picks the enforcer of `record`, and so the composition.

| the supplier tracks | so | enforcer of `record` |
|---|---|---|
| the **entity** (a customer, a role, a bucket): it persists, readable by a unique key | an end exists at the supplier: "this role is as declared" | supplier |
| the **entity**, with a read that lags its writes, or a unique key it does not enforce | an end exists at the supplier, and the supplier cannot be trusted to show it in time | converger: our record, unique on the key, says "it landed" at once. a lock only orders the calls; it records naught |
| only an **event** (an sms sent, a charge made, a letter mailed): that it happened, under an id of the supplier's | no end exists at the supplier. our record makes one: the step "send" becomes the end "this sms is sent" | converger |

an idempotency key is the supplier's short memory of an event. it names an act and it expires, so it serves `exclusion`, never `record`.

## .the compositions

a converger picks one enforcer per facet. three compositions cover what we build, told apart by one question: where is "it landed" known?

| composition | "it landed" is known by | identity | record | borrows an exclusion to | grain | example |
|---|---|---|---|---|---|---|
| **passthrough** | the supplier, which converges on the unique key itself | supplier | supplier; no read by us | naught | communicator | `.example=positive.dao-via-passthrough` |
| **get then set** | the supplier, readable by the unique key | supplier | `get-from-supplier` | close the twin create, where the supplier does not enforce the key | communicator | `.example=positive.role-via-get-then-set` · `.example=positive.customer-via-get-then-set-with-exclusion` |
| **own record** | our record, by its ref | converger: `assign-exid` | `set-own-record` | close both windows: two calls at once, and a crash before the ref | orchestrator | `.example=positive.sms-via-own-record` · `.example=negative.sms-via-own-record-with-no-exclusion` |

which one: the highest that the supplier allows.

| the supplier offers | compose |
|---|---|
| a declared end: a put by key, a native upsert | passthrough |
| steps on an entity, and a read by unique key | get then set |
| steps that leave only an event | own record |

an exclusion is never a composition of its own: an idempotency key with no record behind it dedupes for a window, and then forgets.

## .when, and why

- **when** — wherever an operation of ours would call a supplier that takes a step. one converger per remote act; it is the only caller of that raw call
- **why at all** — every operation above a converger is declarative with no work of its own (`philosophy.convergers-sit-nearest-the-leaves`)
- **why structural** — a unique key and a recorded outcome cover every caller, retry, and replay. a check in each caller covers only the paths that pass it (`rule.forbid.operational-idempotency`)

## .the hazards, and the structural cure for each

a retry is covered by the shape. two windows are left, where the record cannot yet show the act.

| composition | two calls at once | a crash after the step, before the record |
|---|---|---|
| passthrough | the supplier's unique key refuses the twin | none: the step is the record |
| get then set | the supplier's unique constraint refuses the twin create; read again. with none, `exclude-via-idempotency-key` covers two calls with one request; for two calls with two payloads, `exclude-via-mutex` | none: the supplier is the record |
| own record | `exclude-via-record-status`: storage lets one call take the step | `exclude-via-idempotency-key` where the supplier takes a key; else the retry repeats the step, and that window is a declared assumption |

a race is never cured by a check in code (`rule.forbid.check-then-write`).

three failures recur in convergers that look correct under one call at a time. each has a rule:

| the failure | the rule |
|---|---|
| the step is taken before our record of it exists | `rule.forbid.steps-before-their-record` |
| an idempotency key is asked to keep a resource unique | `rule.forbid.idempotency-keys-as-unique-keys` |
| the supplier's "already exists" on a create is thrown as a failure | `rule.forbid.refused-twin-creates-thrown-as-failures` |

## .declarative vs imperative idempotency

| | how the re-run is made safe | in this catalog |
|---|---|---|
| **declarative** (structural) | the operation's shape: a declared end, a unique key, a recorded outcome | every tactic here |
| **imperative** (operational) | a check in the path that skips the repeat: a dedupe table, an "already ran" flag | none: forbidden as the floor |

a converger is where the declarative kind is built once, so that no caller needs the imperative kind (`define.structural-idempotency`).

## .how it ties to the grains

a tactic is a move inside a converger; a converger is a role; a grain is what an operation composes (`define.domain-operation-grains`). passthrough and get then set are communicators: each wraps one supplier. own record is an orchestrator: it joins a dao with a raw sdk communicator. no transformer is a converger.

## .how it ties to the field

- cfengine's convergent operators (burgess), and "convergent actions" (couch & sun): an action that checks what is, and fixes only the difference
- kubernetes controllers: a level-triggered reconcile of declared against observed
- terraform: a plan computed against the present, applied at once
- stripe: an idempotency key for a retried request

each is quoted, from its page, in `philosophy.declarative-converges-imperative-escalates.[philosophy]`.

## .by smell

| the smell | reach for |
|---|---|
| a raw sdk call in an orchestrator | a converger for that remote act |
| find, send, then record | `set-own-record`: the record first, then the step, then its outcome |
| an sdk wrapper that reads our storage | own record: the sdk stays raw; the converger joins it with the dao |
| a caller that picks `create` vs `update` | `get-from-supplier`: the converger picks, from one read |
| an idempotency key that is a random value per call | `exclude-via-idempotency-key`: build it from the request, so a retry repeats it |
| an idempotency key built from the unique key alone, to keep a resource unique | `rule.forbid.idempotency-keys-as-unique-keys`: a failed or changed request stays pinned until the key expires |
| an idempotency key as the only dedupe | a record behind it: the key expires |
| two sends under load | the `exclusion` tactic for the composition in use |

## .what this catalog is, and is not

- a tactic here shapes an **operation**: its identity, its record, its exclusion
- a transaction pattern (`catalog.of=pattern.transaction._`) is a move at one **write**. the tactics here use those as parts: `supplied-exid`, `idempotency-key`, `unique-constraint-on-natural-key`, `optimistic-lock`, `guarded-status-transitions`
- `operational.guard` and `operational.router` name the branches inside a converger (`define.operational.guard-vs-router`)

## .see also

- `define.converger` — the term
- `define.converger.vs=grains` · `define.converger.vs=adapter` — how it relates to the grains, and to an adapter
- `define.structural-idempotency` — the objective
- `philosophy.convergers-sit-nearest-the-leaves` — why the converger sits where it does
- `rule.prefer.declastruct` (mechanic) — get then set, as a package shape

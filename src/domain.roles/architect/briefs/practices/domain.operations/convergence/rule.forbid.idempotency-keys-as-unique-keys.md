# rule.forbid.idempotency-keys-as-unique-keys

## .what

never ask an idempotency key to keep a resource unique, or to say what exists. it names one **request**. build it from that request, and get uniqueness from a unique key.

## .two keys, never blurred

| | unique key | idempotency key |
|---|---|---|
| names | a **resource** | a **request**: one act, with its payload |
| kept by | storage, for the life of the record | the supplier, for a window |
| answers | "which resource is this?" | "have i seen this exact request?" |
| a second use | finds the same resource | replays the first result; refused when the payload differs |
| enforces | `identity` | a bounded `exclusion`: repeats of one request, inside the window |

## .why a key from the unique key alone fails

it looks like the way to make the supplier enforce the unique key: one email, one key, one customer. the supplier does not read it that way. it pins the key to the **first request and its result**, until the key expires:

- **a failure is replayed.** the first create fails after the supplier began to execute it. each retry under that key gets the same failure back
- **a repair is refused.** the caller corrects the payload and retries. the key is the same and the payload is not, so the supplier refuses the request
- **a later change is refused.** the same is true of any later request about that resource, inside the window

so the resource cannot be created until the key expires. the key was asked to name a resource, and it names a request.

## .why a key from the request works

build the key from all that the request carries: the unique key and the payload. then:

- a retry of one request repeats the key, and the supplier lets one land
- a corrected request has a new key, and passes
- same key, other payload cannot occur

the cost is the bound: two calls with one unique key and two payloads send two keys. where the supplier does not enforce the unique key, both can create, and a twin lands. no idempotency key closes that. only a unique key does: the supplier's, or one on a record of ours (`tactic=assign-exid` · `tactic=set-own-record`).

where a record of ours fixes the payload (an `Sms` unique on its `exid`), the record's key names the request, and serves as the idempotency key.

## .the smell

- `idempotencyKey: hash(resource.email)` at a supplier that does not enforce the email
- `idempotencyKey: uuid()` · a key with `now()` in it: a retry gets a new key
- prose that calls an idempotency key "the unique key"
- "the idempotency key keeps it unique"
- an idempotency key as the only dedupe, with no record behind it

## .the cure

```ts
// 👍 the key names the request: unique key and payload
idempotencyKey: asHashSha256(serialize(customerDesired))
```

and for `identity`, one of:

| the supplier | identity is kept by |
|---|---|
| enforces the unique key | its unique constraint: the twin create is refused, read again (`rule.forbid.refused-twin-creates-thrown-as-failures`) |
| does not enforce it, and a twin is tolerable | a declared assumption, with the cost of a twin named |
| does not enforce it, and a twin is not tolerable | a record of ours, unique on the key (`catalog.of=tactic.converger._.example=positive.sms-via-own-record` shows the composition) |

## .enforcement

- a resource's uniqueness rested on an idempotency key = **blocker**
- an idempotency key built from the unique key alone, where the payload can vary = **blocker**
- a random or time-based idempotency key = **blocker**
- an idempotency key treated as the record of "it exists", with no read by unique key behind it = **blocker** (`rule.forbid.operational-idempotency`)

## .sources

stripe, idempotent requests (https://docs.stripe.com/api/idempotent_requests), read from the page, trimmed with "…" at words this repo's term hooks refuse:

- "the idempotency layer compares … parameters to those of the original request and errors if they're not the same"
- keys can be removed "after they're at least 24 hours old"
- "if … parameters fail validation, or the request conflicts with another request … we don't save the idempotent result"

so at that supplier a validation failure is not pinned, and a failure after the endpoint began its work is.

## .see also

- `rule.forbid.idempotency-keys-as-unique-keys.example=negative.customer-create-pinned-by-a-key-from-the-email-alone` — the failure, in a surf school
- `catalog.of=tactic.converger._.example=positive.customer-via-get-then-set-with-exclusion` — the key built from the request, and the window it leaves
- `catalog.of=tactic.converger.facet=exclusion.enforcer=supplier.tactic=exclude-via-idempotency-key` — the tactic, with its bound
- `rule.forbid.steps-before-their-record` · `rule.forbid.refused-twin-creates-thrown-as-failures` — the peer hazards of a converger

# rule.forbid.refused-twin-creates-thrown-as-failures

## .what

in a converger that reads the supplier and then creates, never throw the supplier's "already exists" refusal as a failure. that refusal is the answer to the read: the resource is there. read again, and go on down the found path.

## .why

- **the refusal is the supplier's exclusion at work.** two calls both read "absent"; one create lands; the supplier refuses the other by its unique key. the declared end is now true for both
- **thrown, it turns a converged end into an error.** the caller declared "this role exists", the role exists, and the caller is told it failed. it retries, or it alarms
- **it breaks the promise of the verb.** `set({ findsert })` says "found or made". a call that loses the race found it, by another road

## .the smell

- `get`, then `create`, with no catch on the create
- a catch on the create that wraps and rethrows every error alike
- a test of two calls at once that expects one to reject

## .the cure

catch the one error the supplier uses for "already exists", and no other (`rule.forbid.failhide`). then read again by the unique key, and treat the result as found:

- a findsert returns it
- an upsert compares it with the declared end, and closes the difference

every other error is thrown as it came.

## .enforcement

- a supplier's "already exists" on a create, in a get-then-set converger, thrown to the caller = **blocker**
- that error caught by a catch that also swallows others = **blocker** (`rule.forbid.failhide`)
- no test of two calls at once for a get-then-set converger = **nitpick**

## .see also

- `rule.forbid.refused-twin-creates-thrown-as-failures.example=negative.role-create-refused-under-two-calls` — the failure, as found, and the repair
- `catalog.of=tactic.converger._.example=positive.role-via-get-then-set` — the composition
- `catalog.of=tactic.converger.facet=identity.enforcer=supplier.tactic=adopt-unique-key` — the key the supplier refuses by
- `rule.forbid.steps-before-their-record` · `rule.forbid.idempotency-keys-as-unique-keys` — the peer hazards of a converger

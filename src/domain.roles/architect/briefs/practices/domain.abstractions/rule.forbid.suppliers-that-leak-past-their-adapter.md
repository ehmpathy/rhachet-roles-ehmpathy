# rule.forbid.suppliers-that-leak-past-their-adapter

## .what

never let a supplier show past its adapter. a caller knows the frame and never the supplier: it does not branch on which adapter it has, catch the supplier's errors, read the supplier's ids, or speak the supplier's names.

the supplier may be an outside party or one of our own: a second database, a peer service, a fake.

## .why

- the caller's cases multiply by the number of suppliers; the adapter frame exists so they add
- a second supplier cannot take the first one's place: every leak is a line to change in a caller
- the supplier's quirks spread through the domain, and outlive the supplier
- a test cannot hand in a fake, since the caller expects the real one's shape

## .the smell

- `if (via === 'stripe')` in a caller
- a domain operation that catches `StripeCardError`
- a domain object with a field named for the supplier: `stripeCustomerId`
- an adapter that returns the supplier's own response type
- a caller that retries because "this supplier is flaky"

## .the test

*could a second supplier take this one's place with no change to a caller?* yes → sealed. no → the supplier leaks.

## .the cure

1. cast inside the adapter: their object into ours, on the way out; ours into their call, on the way in (`define.contract-translation`, domain.contracts)
2. cast their errors too: into the frame's own, declared in the common contract
3. keep their id as a ref the adapter owns, under a name of ours (`exid`), never a field named for them
4. move each retry, rate limit, and quirk into the adapter

## .what is not a break

- the choice of supplier, by name, at the entry point or in config: `via: 'stripe'`
- a log line inside the adapter that names its supplier
- the supplier's own terms inside the adapter's body

## .enforcement

- a caller that branches on the supplier behind a frame = **blocker**
- a supplier's type, error, or name in a domain object or a domain operation = **blocker**
- an adapter that returns the supplier's own shape = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` — the tactic
- `rule.forbid.supplier-specific-terms-in-an-adapter-contract` — the same leak, in the common contract itself
- `rule.forbid.contract-types-borrowed-across-namespaces` (domain.contracts/translation) — their shape never travels inward
- `rule.forbid.leaky-abstractions` — the same defect, on one shape

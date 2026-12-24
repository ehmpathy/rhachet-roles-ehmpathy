# rule.forbid.supplier-specific-terms-in-an-adapter-contract

## .what

never shape the common contract of an adapter frame by one supplier's quirks. its operations, inputs, outputs, and errors are named in our domain's words, and each one can be supplied by every supplier.

## .why

- the first supplier's shape, taken as the contract, makes every later adapter an emulation of the first
- an input that one supplier alone honors is a constraint that varies by instance, in the contract (`rule.forbid.constraints-that-vary-by-instance`)
- the domain learns the supplier's words through the contract, with no leak a reviewer can point at
- the swap the frame promised is lost the day it is first needed

## .the smell

- a contract with `paymentIntentId`, where the domain says "payment"
- an input documented as "ignored by square"
- a contract that mirrors one supplier's api, method for method
- an adapter for the second supplier full of no-op bodies and emulated steps
- an error in the contract named for one supplier's failure

## .the test

*could each supplier supply every operation and honor every input, with no no-op and no emulation?* yes → a common contract. no → it is one supplier's, renamed.

## .the cure

1. write the contract from what the callers ask, in domain words, with two suppliers in view
2. an input only one supplier needs → the adapter takes it at its own construction, never per call
3. a capability only one supplier has → leave it out of the frame; a caller that needs it uses that supplier's own contract, by name
4. rename what is left of the supplier's terms

## .what is not a break

- a contract drawn from one real supplier and one fake, in domain words: the fake is a second instance
- an established standard that every supplier already speaks

## .enforcement

- a supplier's name or term in the common contract of an adapter frame = **blocker**
- an input or operation that only one supplier can honor = **blocker**
- a contract drawn from one supplier alone, with no second in view = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` — the tactic
- `rule.forbid.suppliers-that-leak-past-their-adapter` — the same leak, past the adapter
- `rule.forbid.consumer-shaped-contracts` (domain.contracts/structure) — the mirror: a contract shaped by one caller
- `rule.forbid.partial-instances` — what the second adapter becomes

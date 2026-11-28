# rule.forbid.entities-named-for-one-stage

## .what

a persisted entity is named for what it is, never for one stage of its life. `CreditPurchase`, not
`CreditPurchaseStarted`; `Order`, not `OrderDraft`. the stages (started, paid, abandoned) are read
from the facts that cite it.

## .why

- **the name invites a second object.** an entity named `PurchaseStarted` implies a `PurchasePaid`
  to come, and the purchase splits across two homes
- **the domain names the object.** a pro "buys credit"; no one in the deal says "a purchase
  started" has his money. the stage is a fact about the purchase, not the purchase
- **it hides the lifecycle.** a reader of `PurchaseStarted` cannot tell where the paid stage lives

## .the boundary

`rule.require.treestruct` (mechanic) sanctions `[...noun][state]?`, e.g. `invoiceDraft`. that is a
**variant shape**: a type whose fields differ by stage, read off the entity. it stands. this rule
binds the **stored entity**, whose stage changes while its identity stays. an immutable event named
in the past tense (`CreditPurchased`) is a fact, and is also out of scope.

## .the test

for a persisted entity with a stage word in its name: does the same identity move to another stage
later? yes → rename it for what it is; derive the stage. no → it is an event or a variant.

## .example

surf school: 👎 `LessonPackPurchaseStarted { surfer, pack, checkoutRef, startedAt }` stored, then a
ledger record on payment. 👍 `LessonPackPurchase { surfer, pack, checkoutRef, startedAt }`; paid =
a ledger `purchase` record that cites it.

## .the measured case

gads, 2026-10-25: `ProtoolsLeadgenCreditPurchaseStarted` passed six peer rounds, two blind reviews,
and the domain-truth lane, each with its deal sentence intact. the commander asked whether it was
just a `CreditPurchase`. it was.

## .enforcement

- a stored entity named for one stage of a lifecycle it moves through = **blocker**
- a stage-suffixed variant type, or a past-tense event = allowed

## .see also

- `rule.forbid.state-stamps-that-restate-events` — where the stages are read from
- `rule.require.domain-objects-stated-in-the-deal` — the deal sentence names the object

---

written by human + beaver 🦫

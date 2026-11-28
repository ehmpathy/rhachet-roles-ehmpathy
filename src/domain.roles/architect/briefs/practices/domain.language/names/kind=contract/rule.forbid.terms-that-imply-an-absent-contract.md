# rule.forbid.terms-that-imply-an-absent-contract

## severity: blocker

never name a value with a word that, read by a customer, a pro, or counsel, implies a contract
term we do not have: "agreed price", "contract rate", "guaranteed", "locked", "bound".

## .the trigger

the term could appear on an invoice, a receipt, a dispute, or a terms page → ask: would counsel
have to defend this word? yes, and no such contract exists → it is forbidden.

## .why

names leak to surfaces. a field called `agreedPrice` becomes "agreed price" in an sms, a
dashboard, a dispute reply. each is a legal claim; where the repo keeps legal hazard briefs or a
counsel handoff, cite them beside the term.

## .see also

- `rule.forbid.terms-that-shift-a-commitment` — the same defect, aimed at who made the promise
- `rule.forbid.contracts-with-unstated-entitlements` (architect) — the contract, made explicit

## .enforcement

a value named with contract language that no signed or recorded term backs = **blocker**

---

written by human + beaver 🦫

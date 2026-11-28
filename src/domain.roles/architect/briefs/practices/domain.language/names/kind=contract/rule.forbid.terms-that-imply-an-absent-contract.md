# rule.forbid.terms-that-imply-an-absent-contract

## severity: blocker

never name a value with a word that, read by a customer, a pro, or counsel, implies a contract
term we do not have: "agreed price", "contract rate", "guaranteed", "locked", "bound".

## .the trigger

the term could appear on an invoice, a receipt, a dispute, or a terms page → ask: would counsel
have to defend this word? yes, and no such contract exists → it is forbidden.

## .why

names leak to surfaces. a field called `agreedPrice` becomes "agreed price" in an sms, a
dashboard, a dispute reply. each is a legal claim (`hazard.*` briefs; `handoff.to=counsel.md`).

## .enforcement

a value named with contract language that no signed or recorded term backs = **blocker**

---

written by human + beaver 🦫

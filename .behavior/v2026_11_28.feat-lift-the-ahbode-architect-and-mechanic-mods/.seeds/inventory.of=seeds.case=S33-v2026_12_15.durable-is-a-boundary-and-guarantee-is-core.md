# S33: durable is a contract boundary; to guarantee is core to a contract

## .said
feels like it fits in that catalog tbh

cause i think there are two sides to a durable boundary; e.g., persisted data has 2 sides, just over time

so what should we declare within guarantee? i.e., it seems like we do need a guarantee on contracts

its a core part of contracts, to guarantee. even if we just say 'backcompat' and unify constraint.guarantee + boundaries

its a fundamental core

so how do we better decompose it? yeah seems like persistence is a case of release boundary; but don't we also forbid cross service persistence reach? so maybe we should just say 'over time' is considered and formalize that forbid violation of single service persistence ownership

## .settled
- a boundary has two sides, apart in place or apart in time; persistence is the release boundary, apart in time
- persistence has one owner on both sides: no second component reaches it
- the durable boundary is a term over the boundaries, not a fourth member
- `guarantee` remains a part of `domain.contracts`: to guarantee is core to what a contract is
- what `guarantee` declares joins the guarantee of `domain.constraints` with backcompat, which the release boundary sizes

## .landed
| artifact | where |
|---|---|
| persistence, apart in time | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary.kind=release.md` |
| the term durable boundary | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary._.md` |
| the guarantee part | `src/domain.roles/architect/briefs/practices/domain.contracts/guarantee/` |

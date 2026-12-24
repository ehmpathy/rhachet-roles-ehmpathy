# S27: a release boundary declares the severity of the backcompat guarantee

## .said
yes, we need to formalize the release boundary concept as part of contracts. release boundaries declare the backcompat guarantee severity.

yes, exactly. let's formalize and enrule; maybe it gets its own namespace of domain.contracts/boundaries?

## .settled
- the release boundary is a concept of contracts, with a brief of its own
- it is a scale, not a yes or a no: its severity says how strong the backcompat promise is and how long it lasts
- every contract declares its severity
- the concept and its rules sit in their own cluster under `domain.contracts`

## .landed
| artifact | where |
|---|---|
| the term and its severities | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary.kind=release.md` |
| the three boundaries, side by side | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary._.md` |
| every contract declares its severity | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/rule.require.declared-release-boundary-on-contracts.md` |
| a promise sized too weak | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/rule.forbid.breaks-past-a-release-boundary.md` |
| a promise sized too strong | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/rule.forbid.backcompat-ceremony-within-a-release.md` |
| the term, in the repo's glossary | `.agent/repo=.this/role=any/briefs/domain.terms/release-boundary.md` |

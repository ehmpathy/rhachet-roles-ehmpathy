# S26: within a release, the proof is the code; across one, citations

## .said
within release boundaries, proof is the code; across release boundaries, we need citations. does that answer?

why wasn't that clear to you already? what fundamental principle was missed?

feels like that should not have needed to be clarified

ok, so what rules and briefs do we need to add to ensure this is not ambiguous going forward

## .settled
- the proof that a concept must be exposed takes its form from the release boundary, never from a folder, a layer, or a subdomain
- within one release the caller is in the code, and the code is the proof
- across a release boundary the consumers are out of view, and the proof is written, with citations
- a scope drawn by how code is arranged names no boundary; a rule or a design names the boundary it depends on

## .landed
| artifact | where |
|---|---|
| proof by severity | `src/domain.roles/architect/briefs/practices/domain.contracts/isolation/rule.forbid.unproven-contract-surface.md` |
| the same, condensed | `src/domain.roles/architect/briefs/practices/domain.contracts/isolation/rule.forbid.unproven-contract-surface.md.min` |
| the forbid on scopes drawn by structure | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/rule.forbid.scopes-drawn-by-structure.md` |

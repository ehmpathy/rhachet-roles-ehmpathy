# S20: contracts insulate for three purposes; clusters are isolation, structure, guarantee

## .said
so lets restructure to domain.contracts/{isolation,structure,guarantee}?

and also, we should have zoom-in docs which connect the extant lessons to the insulation physical domain metaphors (or extend them)

another philosophical stance is that contracts must maximally insulate the internal complexity to simplify via abstraction. but also, to prevent ossification via backcompat support. but also, to curate a pit of success via the elimination of excess rope. each of these perspectives should be separately enbriefed and cataloged together

## .settled
- the clusters of `domain.contracts` are `isolation`, `structure`, `guarantee`
- `define.deriver-and-officiator` is an ownership brief
- each physical lesson gets a zoom-in that ties it to the rules that already enforce it
- a contract insulates for three purposes: simplicity for the caller, freedom from ossification for the producer, a pit of success for the invariants. one brief each, one catalog over them
- new rules are written only for a gap no extant rule covers

## .landed
| artifact | where |
|---|---|
| the philosophy and its catalog of purposes | `src/domain.roles/architect/briefs/practices/domain.contracts/philosophy.contracts-insulate-complexity.md` |
| the three purposes | `…/domain.contracts/philosophy.contracts-insulate-complexity.purpose=*.md` |
| the six lessons | `…/domain.contracts/philosophy.contracts-insulate-complexity.lesson=*.md` |
| the metaphor, weighed | `…/domain.contracts/philosophy.contracts-insulate-complexity.vs=physical-insulation.md` |
| the gap rules | `…/domain.contracts/guarantee/rule.require.declared-limits-on-contracts.md` · `…/domain.contracts/isolation/rule.prefer.audit-the-busiest-boundaries-first.md` |
| the clusters | `…/domain.contracts/isolation/` · `…/structure/` · `…/guarantee/` |

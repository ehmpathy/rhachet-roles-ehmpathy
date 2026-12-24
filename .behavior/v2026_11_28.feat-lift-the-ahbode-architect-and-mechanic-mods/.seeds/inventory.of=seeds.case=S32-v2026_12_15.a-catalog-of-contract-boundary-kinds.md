# S32: a catalog of contract boundary kinds

## .said
should we define release, control, and auth boundaries next to release boundary in the contract boundary dir too?

probably we want a catalog of contract boundary kinds instead yeah

how about variant.of=contract-boundary.kind={release,control,auth} ?

catalog.of=contract-boundary. is probably better tbh

## .settled
- the three contract boundaries (release, control, auth) are defined in one place, the `boundary` directory
- each is a member of one catalog, filed as `catalog.of=contract-boundary.kind=release|control|auth`, the way the four contract namespaces are filed
- no `variant.of=` form: the catalog form is the house's
- the rules of the auth boundary sit beside its member, not in `translation`
- the example catalog of contract surface sits at the cluster root, since its cases span the cluster

## .landed
| artifact | where |
|---|---|
| the catalog | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary._.md` |
| the release member | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary.kind=release.md` |
| the control member | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary.kind=control.md` |
| the auth member | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/catalog.of=contract-boundary.kind=auth.md` |
| the auth rules | `src/domain.roles/architect/briefs/practices/domain.contracts/boundary/rule.forbid.unverified-inputs-past-the-auth-boundary.md`, `rule.forbid.unfiltered-facts-across-the-auth-boundary.md` |
| the example catalog | `src/domain.roles/architect/briefs/practices/domain.contracts/catalog.of=example.contract-surface._.md` |

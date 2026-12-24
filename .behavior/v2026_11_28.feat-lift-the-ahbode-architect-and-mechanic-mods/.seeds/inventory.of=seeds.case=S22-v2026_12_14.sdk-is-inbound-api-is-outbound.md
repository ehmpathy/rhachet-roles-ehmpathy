# S22: sdk is inbound, api is outbound

## .said
sdk is inbound, api is outbound

## .settled
- `Sdk*` names another party's contract that we consume: inbound toward us
- `Api*` names our own contract that we publish: outbound from us
- a client we ship for the callers of our own `Api*` is part of `Api*`, never `Sdk*`
- the prefix has one direction each; the open question on a two-way `Sdk` is closed

## .landed
| artifact | where |
|---|---|
| the direction table | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/catalog.of=contract-namespace._.md` |
| sdk is inbound only | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/catalog.of=contract-namespace.kind=sdk.md` |
| the app's client of the gateway is not `Sdk*` | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.app-code-typed-outside-its-app-namespace.md` |
| `Sdk*` in the scope of the borrow rule | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.contract-types-borrowed-across-namespaces.md` |

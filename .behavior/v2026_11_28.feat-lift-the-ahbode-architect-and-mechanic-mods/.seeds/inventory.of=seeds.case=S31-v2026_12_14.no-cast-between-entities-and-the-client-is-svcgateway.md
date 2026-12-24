# S31: no cast between entities; the app's client is `svcGateway`

## .said
yeah, blocker, exactly [to: is a cast from one entity to another ever sound? two rules make it a blocker]

svcGateway is fine in the client. got a different example?

## .settled
- a cast from one entity to another entity about the same subject is a blocker, with no exception on record
- in app code, the client of the gateway is named `svcGateway`; it takes no prefix of its own, and never `Sdk*`

## .landed
| artifact | where |
|---|---|
| the forbid on casts between entities | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.casts-between-distinct-entities.md` |
| the name of the client | `src/domain.roles/architect/briefs/practices/domain.contracts/translation/rule.forbid.app-code-typed-outside-its-app-namespace.md` |
| the cast blocker, in native terms | `src/domain.roles/architect/briefs/practices/domain.language/terms/rule.require.native-terms-per-bounded-context.md` |

# rule.require.declared-release-boundary-on-contracts

## .what

every contract declares the severity of its release boundary: who may consume it, and so how long its backcompat is owed (`catalog.of=contract-boundary.kind=release`). a reader learns it from the contract, never from a search for its callers.

## .how it is declared

| the contract | declares its severity by |
|---|---|
| a context with a prefix | the prefix: `Svc*` our own service · `App*` our own app · `Api*` another party |
| a package | what its public entry exports. all else is the same release |
| a cli, a public endpoint, an emitted event | its place in `contract/`, and its header: who it is for |
| a file's export inside one repo | naught to add: it is the same release |

where a contract's reach is wider than its declared severity (an internal export that another repo imports), the reach wins, and the declaration is wrong.

## .why

- the severity decides what a change costs. an author who cannot see it either breaks a consumer, or keeps a shape for consumers that never were
- a contract with no declared audience gains one by accident: whoever found it (`rule.forbid.implicit-contracts`, domain.abstractions)
- every rule that depends on the release boundary needs this answer first

## .the smell

- "who uses this?" answered by a search across repos
- a deep import of a file the package never exported
- an endpoint with no prefix, reached by our app and by a partner alike
- a change delayed "in case someone depends on it"
- a contract described as "internal" that another team's repo imports

## .the test

*from the contract alone, can a reader say who must act if it breaks?* yes → declared. no → undeclared.

## .the cure

1. name the far side: the same release, our own service, our own app, or another party
2. give it the prefix or the place that says so
3. close each reach beyond the declared severity: remove the deep import, or raise the declaration
4. where one contract serves two severities, split it in two (`rule.forbid.mislabeled-contract-namespaces`, translation)

## .enforcement

- a contract reachable across a release boundary with no declared severity = **blocker**
- a contract consumed at a higher severity than it declares = **blocker**
- one contract that serves two severities = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-boundary.kind=release` — the severities
- `catalog.of=contract-guarantee-part._` (guarantee) — the audience, first of the seven parts of a guarantee
- `rule.forbid.mislabeled-contract-namespaces` (translation) — the prefix says the wrong side
- `rule.forbid.implicit-contracts`, `rule.require.narrow-contracts` (domain.abstractions)

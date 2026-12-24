# rule.forbid.contract-types-borrowed-across-namespaces

## .what

never use another namespace's type as your own contract's type. each namespace (`Svc*`, `Api*`, `App*`, `Sdk*`) declares its own type for what crosses its boundary, even where that type is, today, an alias of another's.

```ts
// 👎 the app's contract speaks the service's type
const getSurfer = (): Promise<SvcSurfers.Surfer>

// 👍 the app declares its own, as an alias while the two agree
export type Surfer = SvcSurfers.Surfer;      // AppCommon.Surfer
const getSurfer = (): Promise<AppCommon.Surfer>
```

reuse is fine, and common: `App*` reuses `Svc*` types, `Api*` and `App*` reuse each other's. what is forbidden is reuse with no declared type of one's own.

scope: an external boundary (`Svc* → App*`, `Svc* → Api*`, `App* ↔ Api*`, theirs `→ Sdk*`). an `Sdk*` declares our own shape of another party's object and casts theirs into it; their type never travels inward. between two `Svc*` contexts the duty inverts: the owner's declaration is the only one, and a peer keeps a ref (`rule.forbid.redeclared-domain-objects-across-services`).

## .why

- **the two change at different paces.** `SvcSurfers.Surfer` changes ahead of the app. on that day, the gateway must translate the new service type into the type the released app still expects. with an alias, that target has a name and a home; the alias becomes a declared type, and the gateway gains one cast. with a borrowed type, there is no target: every use site in the app is the contract
- **the alias is the cheapest translation.** it is the identity cast, written down. it costs one line and declares that a translation exists here, though it is empty today
- **the alias is not speculative.** it opens naught: the object already crosses. it names what crosses, and it is owed by who is on the far side (a reader we cannot migrate on our schedule), never by a variance we expect
- **a borrowed type is a path around the boundary.** a change inside one namespace reaches every reader of the other with no contract between them (`philosophy.contracts-insulate-complexity.lesson=thermal-bridge`)
- **the outer namespace is the list of what we externalize.** with borrowed `Svc*` types there is no such list, and what leaves is promised far longer than what stays (`philosophy.own-inside-translate-at-the-edge`)
- **the name says the trust.** `AppCommon.Surfer` is read across the auth boundary; `SvcSurfers.Surfer` is not (`catalog.of=contract-namespace._`)

## .the smell

- an `App*` or `Api*` contract whose input or output is typed `Svc*.…`
- a gateway that returns a service's type untouched, with no type of the outer namespace named
- an import of a service's types package in app code, beyond the one file that declares the aliases
- a service change that forces an app release

## .the test

*if the inner type changed tomorrow and the outer side could not release, where would the old type be declared, and where would the cast go?* a named type and the gateway → sound. no answer → the type is borrowed.

## .the cure

1. declare the outer namespace's type in its own package: an alias where the two agree
2. type every contract of that namespace by its own type
3. the gateway casts inner → outer by a named transformer (`asAppCommonSurfer({ surfer })`), the identity while they agree
4. the day they part: replace the alias with a declared type, and fill the cast. no use site changes

## .enforcement

- a contract of one namespace typed by another namespace's type = **blocker**
- a gateway with no named type of the outer namespace to cast into = **blocker**
- an alias kept after the two types have parted, with a cast spread across use sites = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-namespace._` — the namespaces and the auth boundary
- `rule.require.native-terms-per-bounded-context` (domain.language/terms) — each context speaks its own terms
- `rule.forbid.gateway-builds-intent` (domain.objects/owner/layer) — the gateway casts, never builds
- `philosophy.contracts-insulate-complexity.lesson=galvanic-isolation` — translate at the barrier; each side keeps its own ground

# catalog.of=contract-boundary._

## .what

a **durable boundary** = any place a shape is read beyond the one context that wrote it. this catalog itemizes its kinds: three questions asked of every durable boundary, each a member in its own file beside this one.

```
durable(shape)     ⟺  a reader beyond the writer's own context exists, in place or in time
backcompat(shape)  ⟺  durable(shape) ∧ that reader cannot change in the same commit
release · control · auth  =  the three questions asked of a durable boundary
```

## .the ladder

who reads this shape, and how far from its writer?

| who reads the shape | durable? | backcompat owed? |
|---|---|---|
| the operation that computed it, or a caller in its own subdomain | no | no |
| a second subdomain, in the same release | **yes** | no: one commit changes both |
| our own later code: a persisted record (apart in time) | **yes** | **yes**: a migration, or the old shape read on |
| our own service · our own app · another party (apart in place) | **yes** | **yes**, by severity |

two thresholds sit on it:

- **durable** begins where a reader beyond the writer's own context exists. from there, the form of the shape binds: each reader has its own policy (`.what durable decides`, below)
- **backcompat** begins where that reader cannot change in the same commit. from there, the promise must last (`define.backcompat`, guarantee)

the test for durable: *is this value read outside the subdomain that computed it, or after the run that computed it: from persistence, a payload, or an export?* this catalog is the one home of the term; a rule that depends on it cites this brief.

## .the three kinds

| boundary | the question it asks | its answers | member |
|---|---|---|---|
| **release** | do the two sides release together, and if not, can we list and migrate the far side? | a severity: the same release · our own service · our own app · another party; apart in place, or in time (persistence) | `catalog.of=contract-boundary.kind=release` |
| **control** | do we own the far side, so that we can repair it at its source? | intra-org · extra-org | `catalog.of=contract-boundary.kind=control` |
| **auth** | is the caller already authenticated and authorized when the call arrives? | inside · across | `catalog.of=contract-boundary.kind=auth` |

## .what each decides

| the matter | decided by | the rule |
|---|---|---|
| how long backcompat is owed; what a break costs | release | `catalog.of=contract-boundary.kind=release` |
| whether a guarantee is itemized | release | `define.constraint.kind=guarantee` (domain.constraints) |
| the form of the proof that a concept must be exposed | release | `rule.forbid.unproven-contract-surface` (isolation) |
| whether a lock may span the contract | release | `rule.forbid.locks-across-release-boundaries` (domain.transactions) |
| whether the far side's failure is cured at its source, or buffered | control | `catalog.of=contract-boundary.kind=control` |
| whether we may keep a copy of the far side's data | control | `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) |
| whether their shape is cast into ours on entry | control | `catalog.of=contract-namespace.kind=sdk` (translation) |
| whether inputs are verified on arrival | auth | `rule.forbid.unverified-inputs-past-the-auth-boundary` |
| whether facts are filtered per reader | auth | `rule.forbid.unfiltered-facts-across-the-auth-boundary` |
| whether the contract carries an auth concern | auth | `rule.forbid.auth-concerns-in-svc-to-svc-contracts` (domain.objects/owner/layer) |

## .the namespaces, on all three

| prefix | release | control | auth |
|---|---|---|---|
| none: an internal contract | the same release | intra-org | inside |
| `Svc*` | our own service | intra-org | inside |
| `App*` | our own app | intra-org | across |
| `Api*` | another party | extra-org: their software calls ours | across |
| `Sdk*` | theirs to set, toward us | extra-org: our software calls theirs | none for our call out; across for what they send in (a webhook) |

no two prefixes share all three answers. that is why there are four.

## .the three are independent

- `App*` is intra-org and still released apart: control does not settle release
- `Svc*` is released apart and still inside the auth boundary: release does not settle auth
- a vendor's webhook into our gateway is extra-org and across auth, on a contract whose pace is theirs

a rule that depends on one of them names that one.

## .the test

before a rule or a design is scoped: *does it depend on durable alone, or on one of the three?* name it. a scope that names a folder, a layer, a subdomain, or "a service" has named none (`rule.forbid.scopes-drawn-by-structure`).

## .external boundary: a term over two of the three

an **external boundary** = a durable boundary that is across auth, or extra-org, or both. it is where a translation is owed (`define.contract-translation`, translation).

```
external(boundary)  ⟺  across auth  ∨  extra-org
```

| contract | across auth | extra-org | external? |
|---|---|---|---|
| internal, or `Svc* ↔ Svc*` | no | no | no: the owner's type is the contract |
| `Svc* ↔ App*` | yes | no | yes |
| `Svc* ↔ Api*` | yes | yes | yes |
| theirs `→ Sdk*` | only for what they send in | yes | yes |

release does not set it: two services of ours release apart, and the boundary between them is not external. we can list and migrate each consumer there, so one declaration serves both.

## .what durable decides

durable is the genus, not a fourth kind. control and auth are asked only of a durable shape apart in place: who owns that reader, and is it proven. a persisted record has one owner on both sides, so neither applies.

every rule on what is persisted, sent, or exported rests on this term. four carry it in their names; most do not.

| the matter | on a durable boundary | rules, by cluster |
|---|---|---|
| should it cross at all | only with a proof that no smaller fact serves; only a commitment | `rule.forbid.unproven-contract-surface` · `rule.require.hermetic-subdomains` · `rule.require.receiver-owns-the-use-of-a-handoff` (isolation) |
| its form | a root fact, a named status, a timestamp; never a flag, a derived view, the producer's mechanics, or one reader's shape | `rule.forbid.boolean-flags-on-durable-boundaries` · `rule.require.enums-and-facts-on-durable-boundaries` · `rule.forbid.derived-views-across-durable-boundaries` · `rule.require.root-facts-across-durable-boundaries` · `rule.forbid.internal-mechanics-in-cross-service-contracts` · `rule.forbid.consumer-shaped-contracts` (structure) |
| the fields of a persisted object | named in the deal; no reader shape, no mechanism shape, no aggregate beside its facts | `rule.require.domain-objects-stated-in-the-deal` · `rule.forbid.domain-objects-shaped-by-their-readers` · `rule.forbid.mechanism-shaped-domain-objects` · `rule.forbid.aggregate-fields-on-commitments` · `rule.forbid.root-facts-hidden-in-derived-views` (domain.objects/shape) |
| its type | precise: an illegal value cannot be built, and raw input is parsed once on entry | `rule.forbid.illegal-values-constructible` · `rule.require.precise-constructs` · `rule.require.parse-at-the-boundary` (domain.abstractions) |
| what else a reader can observe | declared, or excluded from the promise | `rule.forbid.implicit-contracts` · `rule.forbid.leaky-abstractions` (domain.abstractions) · `define.constraint.kind=guarantee` (domain.constraints) |
| a second copy | none: one writer, one home; a peer reads the owner | `rule.require.one-writer-per-fact` · `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) |
| a fact sent as an event | carried whole, as of the moment, versioned so order does not matter | `rule.forbid.thin-notifications` · `rule.forbid.order-dependent-consumers` (domain.events) |
| pii | never raw; the owner's concept crosses | `rule.forbid.pii-egress` (domain.privacy) |

the list is a sample, not a registry.

## .see also

- `catalog.of=contract-boundary.kind=release` — the severities
- `catalog.of=contract-boundary.kind=control` — the two sides, and the strategy each side decides
- `catalog.of=contract-boundary.kind=auth` — the two sides, and where auth is paid
- `catalog.of=contract-namespace._` (translation) — the prefixes that name where a contract sits on all three

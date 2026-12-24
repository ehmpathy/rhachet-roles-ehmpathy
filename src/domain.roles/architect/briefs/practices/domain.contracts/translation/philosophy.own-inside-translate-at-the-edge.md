# philosophy.own-inside-translate-at-the-edge

> inside the boundary, one owner declares each object. at the boundary, each side declares its own. the same alias is a defect on one side and a duty on the other.

## .the position

a domain object has one owner and one declaration among our services. where a fact leaves for a reader we do not release with, it is translated into a namespace declared for that reader. no translation inside; always one at the edge.

four claims carry it.

## 1. own inside, translate at the edge

| | between two `Svc*` | across an external boundary |
|---|---|---|
| a second declaration of the object | a second owner: it drifts, gains fields, gets decided from | the contract itself: without it, every use site on the far side is the contract |
| an alias | a defect | a duty |
| rule | `rule.forbid.redeclared-domain-objects-across-services` | `rule.forbid.contract-types-borrowed-across-namespaces` |

what flips the answer is whether an external boundary sits between the two sides: across auth, or extra-org (`catalog.of=contract-boundary._`, boundary). between two services of ours none does. they release apart, but we can list and migrate every consumer, and both sit inside the auth boundary, so the owner's type is the contract and a copy only adds a place to be wrong. a service and a reader across an external boundary differ: they change at paces we cannot join, under different trust, so each needs its own ground and one place where the two are joined (`philosophy.contracts-insulate-complexity.lesson=galvanic-isolation`).

## 2. the consumers we can see set the length of a promise

a contract can change once its consumers are migrated. that needs a list of them.

- **inside**, the list is a search of our own repos. a change to `SvcSurfers.Surfer` is a migration with a known end
- **outside**, there is no list. no search shows which party built on `ApiPartner.LessonMutatedEvent`, or on which field of it. the promise is kept for consumers we cannot see, for as long as one might remain

so what crosses the boundary is promised far longer than what stays (`philosophy.contracts-insulate-complexity.purpose=evolvability`).

## 3. intent sets it again

| namespace | intended for | backcompat owed to |
|---|---|---|
| `Svc*` | peers inside | each consumer we can list, until it is migrated |
| `App*` | our own app alone; internal use, by implication | our app's supported versions, and no other caller |
| `Api*` | foreign consumers, explicitly | each of them: the longest promise we make, open-ended |

`App*` crosses the wire, so a party with a stolen token can reach it; it is untrusted, yet it is promised to no one but our app. `Api*` is an invitation to build. that is why the two are two namespaces, though both cross the same boundary: they differ in who is on the far side, and so in pace and in auth.

## 4. the outer namespace is the list of what we externalize

every object and attribute declared in `App*` or `Api*` is sent out by choice. every one absent is retained inside, and stays free to change. a reader learns the externalized subset from one package; a reviewer sees each addition to it as a diff.

with borrowed `Svc*` types there is no such list: what leaves is whatever the service happens to keep, and a new internal field becomes an external promise by accident.

an **alias** is the cheapest entry on that list: a translation that is empty today, declared so the frame is there the day the two types part.

## .what follows

- the prefix of a namespace says which side of the boundary it is on, so a reader knows the trust and the promise from the name (`catalog.of=contract-namespace._`)
- a translation proves, drops, and renames; it decides no domain rule (`define.contract-translation`)
- outward, a fact is filtered to what its reader may see; inward, an input is verified before a service trusts it
- the outer namespaces are kept small, since each entry costs the most to change

## .the counter-argument

an alias per object is ceremony while the types agree, and a rule with two opposite halves is easy to apply on the wrong side. both are true. the answer is cost: an alias is one line, and its absence is found on the day a released app or a foreign consumer breaks. and the side is never a matter of taste: it is read from the prefix.

## .see also

- `define.contract-translation` — where a translation is owed, and its steps
- `catalog.of=contract-namespace._` — the four kinds, and which constraint binds which
- `philosophy.contracts-insulate-complexity` (domain.contracts) — the parent stance: a contract is an insulator
- `rule.require.one-writer-per-fact` (domain.objects/owner) — one home per fact

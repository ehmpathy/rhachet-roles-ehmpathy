# define.layer-ownership.app-gateway-svc

> **the app owns intent. the gateway owns auth and orchestration, exclusively. each svc owns
> control.** a field or a rule sits in exactly one layer; a second copy is the defect.

## .the layers

| layer | role | owns | never |
|---|---|---|---|
| `app-*` | intent | interprets the actor; sends one unambiguous, non-redundant payload; the idempotency key; `occurredAt`, when the actor acted | the authority on a rule; a svc record shape; a derived id |
| `svc-gateway` | auth + orchestration, exclusively | who the caller is (token to `owner` / `from`); which svc a call goes to; the order of svc calls for one act; a lossless cast | interpret intent, in any case; build intent or a record; add information auth did not yield |
| `svc-*` | control | the rules; the records and their ids; caps and their refusals, coded; `observedAt`, when it detected the act; a contract shape where ambiguous intent cannot be expressed | guess what the caller meant; a shape that admits two readings |

## .the rules, one claim each

| rule | its one claim |
|---|---|
| `rule.require.gateway-is-auth-and-orchestration-exclusively` | the gateway does auth, orchestration, and lossless casts, and no other job |
| `rule.forbid.gateway-interprets-intent` | the gateway never decides what a caller meant |
| `rule.forbid.gateway-builds-intent` | the gateway casts, never builds: no ids, claims, markers, records, rules, or repairs |
| `rule.forbid.gateway-adds-information-beyond-auth` | the only field the gateway may add is one auth yields; never a timestamp |
| `rule.require.app-sends-unambiguous-intent` | the app eliminates ambiguous and redundant intent; it may pre-check, never decide |
| `rule.require.svc-contract-makes-ambiguous-intent-unrepresentable` | the svc contract makes an ambiguous or redundant payload impossible to express, so every caller is forced explicit |
| `rule.forbid.svc-contract-admits-ambiguous-intent` | no contract may accept a payload that parses and still reads two ways |
| `rule.require.svc-interprets-where-no-app-stands` | with no app between actor and svc (a direct webhook), the svc also interprets; the gateway still never does |

## .the test, per field or act

> **who knew it first, and who decides it?**

the actor's choice → the app (or the svc, where no app stands) · who the caller is → the gateway,
from auth · an id, a record, a rule, a refusal → the svc · a reshape that adds no information → a
cast, which the gateway may do.

## .open

**authorization**: central in the gateway, or per svc beside its data. central is convenient and
prevents disjoint overprotection; per svc keeps each rule beside the data it guards. no stance is
taken; a design names which it chose and why.

## .first applied

a capture contract whose gateway built the event exid, claims, markers and `occurredAt`, and
decoded reach from recipient kinds; under this split those move to the svc and the app.

---

written by human + beaver 🦫

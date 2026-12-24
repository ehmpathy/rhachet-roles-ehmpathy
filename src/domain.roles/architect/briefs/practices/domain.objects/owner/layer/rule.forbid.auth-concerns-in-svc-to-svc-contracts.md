# rule.forbid.auth-concerns-in-svc-to-svc-contracts

## .what

a contract between two `Svc*` contexts carries no auth concern: no token, no credential, no check of who the caller is, no second verification of inputs the boundary already verified. it does not need one, and it is forbidden to add one.

auth is paid once, where a call crosses the auth boundary: in the gateway that converts an `Api*` or `App*` call into `Svc*` calls (`svc-gateway` for requests, a consumer service for an inbound event stream). inside, `Svc*` contracts trust that it was paid.

## .why

- **one home.** auth in the gateway and again in each service is the same rule in many places; they drift, and the strictest copy wins by accident
- **a service that checks auth has taken the gateway's job.** it must now know tokens, sessions, and grants, which is mechanics outside its domain (`rule.require.gateway-is-auth-and-orchestration-exclusively`)
- **a token in a `Svc*` contract leaks the outer contract inward.** the service is then tied to how one kind of caller proves itself, and a second kind of caller (an event consumer, a task) cannot call it
- **the trust is declared by the name.** `Svc*` says inside the boundary (`catalog.of=contract-namespace._`)

## .what is not an auth concern

a service still owns its domain's rules about an actor, and refuses by them:

| auth concern — forbidden in `Svc* → Svc*` | domain rule — the service owns it |
|---|---|
| is this token valid? | may this surfer reserve a second board in one slot? |
| who is the caller? | does this lesson belong to this surfer? |
| has this caller the grant to call me? | has this surfer the consent the lesson requires? |

the gateway yields who the actor is (`owner`, `from`) as a plain fact in the payload. the service takes it as given and applies its own rules to it.

## .the smell

- a `Svc*` operation with a token, a jwt, or a session in its input
- a `Svc*` service that calls an identity provider
- a `Svc*` service that re-verifies a signature the gateway verified
- a `Svc*` contract reachable with no gateway in front of it, which then "needs" its own auth

## .the test

*could this call arrive from anywhere but a peer inside the auth boundary?* no → it carries no auth concern. yes → the contract is not `Svc*`; put a gateway in front of it, or name it `Api*` / `App*`.

## .the cure

- move the check to the gateway; pass its result (`owner`, `from`) as a fact
- a service reachable from outside: close that path, so every call arrives through the boundary

## .enforcement

- a token, credential, or caller-identity check in a `Svc* → Svc*` contract = **blocker**
- a `Svc*` service reachable from outside the auth boundary with no gateway = **blocker**
- a domain rule about an actor moved into the gateway in the name of auth = **blocker** (`rule.forbid.gateway-builds-intent`)

## .note

no found case is recorded beside this rule. it rests on an assumption that every path into a `Svc*` context passes a gateway; where that is not enforced by the network, the assumption is owed an entry (`rule.forbid.implicit-assumptions`).

## .see also

- `define.layer-ownership.app-gateway-svc` — its `.open` item weighs authorization in the gateway against per service; this rule covers who the caller is and the verification of inputs
- `rule.forbid.gateway-adds-information-beyond-auth` — what the gateway may yield
- `rule.forbid.mislabeled-contract-namespaces` (domain.contracts/translation) — a contract that fails the test is misnamed

# rule.forbid.unverified-inputs-past-the-auth-boundary

## .what

never let an input from an `App*` or `Api*` caller reach a `Svc*` contract unverified. every such input is untrusted on arrival: who sent it, what it claims, and what shape it has. the gateway (or the consumer service, for an inbound stream) verifies all three, once, and passes inward only what it proved.

an `App*` caller is as untrusted as an `Api*` caller. it is our own code, on a device we do not control, with a token that can be stolen.

## .what is verified at the boundary

| what | the question | passed inward as |
|---|---|---|
| the caller | is this credential valid, and whose is it? | `owner`, `from`: plain facts in the payload |
| the claim | does the input say who the actor is? ignore it; take the actor from the credential | never the caller's own word |
| the grant | may this caller make this call at all? | the call, or a refusal |
| the shape | does the input parse into the declared type? | the parsed value, never the raw body |

the domain rules about the actor stay with the service that owns them (`rule.forbid.auth-concerns-in-svc-to-svc-contracts`). the gateway proves who; the service decides what that surfer may do.

## .why

- **`Svc*` takes the caller as proven, by design.** a `Svc* → Svc*` contract carries no auth concern, because the boundary paid it. an input that slips past unverified is then taken as proven by every service it reaches. this is about who calls, and only that: a service still assumes naught about a peer's insides
- **one home.** verification at the boundary is one place to review and one place to fix. a check left for each service to repeat is the check one service forgets
- **a claim in the body is the caller's word.** `{ surferUuid }` from an app says who the caller wants to be. only the credential says who it is
- **a parse at the boundary turns an assumption into an invariant** we own (`rule.forbid.implicit-assumptions`)

## .the smell

- a gateway that forwards the request body to a `Svc*` call
- an actor, an owner, or a role read from the input, with a credential at hand
- a `Svc*` contract reachable with no gateway in front of it
- "our own app sends it, so it is fine"
- a webhook or inbound event consumed with no check of its signature
- a `Svc*` operation that parses raw input from outside

## .the test

*replay this call with a stolen token and a body you wrote by hand. what reaches the service?* only what the credential proves and the parse accepts → sound. the body, as sent → unverified.

## .the cure

- verify the credential at the gateway; derive `owner` and `from` from it
- parse the body into the outer namespace's declared type; refuse what does not parse, with a `ConstraintError` that names the fix
- cast outer → inner by a named transformer; send that
- close every path to a `Svc*` contract that does not pass the gateway

## .enforcement

- an `App*` or `Api*` input that reaches a `Svc*` contract with no verification of the caller = **blocker**
- the actor taken from the input where a credential says otherwise = **blocker**
- a raw body forwarded inward with no parse = **blocker**
- an `App*` path exempted from verification because the app is ours = **blocker**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-namespace.kind=api` · `catalog.of=contract-namespace.kind=app` — the two kinds this binds
- `rule.forbid.auth-concerns-in-svc-to-svc-contracts` (domain.objects/owner/layer) — the trust this rule pays for
- `rule.require.gateway-is-auth-and-orchestration-exclusively` (domain.objects/owner/layer)
- `rule.forbid.gateway-adds-information-beyond-auth` (domain.objects/owner/layer) — what the gateway may yield
- `rule.forbid.scattered-parse` (domain.abstractions) — parse once, at the boundary

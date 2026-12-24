# rule.forbid.mislabeled-contract-namespaces

## .what

never name a context with a prefix that says the wrong side of a boundary. `Svc*` is inside the auth boundary; `Api*` and `App*` cross it. `App*` is ours on both ends; `Api*` and `Sdk*` cross the control boundary, outbound and inbound (`catalog.of=contract-namespace._`).

## .why

a reader takes what a contract may assume from its prefix: whether its caller is already authenticated, and whose software is on the far side. a wrong prefix is a wrong claim about one of the two:

- a contract external parties reach, named `Svc*` → a reviewer assumes its callers were authenticated, and no one verifies its inputs
- an internal source of truth, named `Api*` → peers treat it as a filtered, slow contract and build a second copy
- a contract for external parties, named `App*` → it is changed at the pace of our own app, and breaks a party we do not release

## .the smell

- a `Svc*` contract reachable from outside the auth boundary with no gateway in front of it
- a `Svc*` event sent over the wire to an external party
- an `Api*` contract that only our own app calls
- one contract served to both our app and external parties under one prefix
- a context with no prefix where others in the repo carry one

## .the test

*who is on the far side of this contract, and was the caller authenticated before the call arrived?*

- a peer inside, already authenticated at the boundary → `Svc*`
- our own app, on an actor's session → `App*`
- another party's software, on its own credentials → `Api*`
- we are the caller, of a contract another party owns → `Sdk*`

two answers for one contract → split it into two contexts.

## .the cure

- rename to the prefix the test gives
- a fact that must reach external parties: keep the `Svc*` source of truth, and publish a filtered `Api*` form beside it (`SvcAppointments.LessonMutatedEvent → ApiPartner.LessonMutatedEvent`)
- one contract with two kinds of caller: one `App*` context and one `Api*` context, each at its own pace

## .enforcement

- a prefix that names the wrong side of the auth boundary = **blocker**
- one contract served to our app and to external parties under one prefix = **blocker**
- a context with no prefix among prefixed peers = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-namespace._` — the four kinds, defined
- `rule.forbid.auth-concerns-in-svc-to-svc-contracts` (domain.objects/owner/layer) — what `Svc*` may assume
- `rule.forbid.event-streams-shaped-by-usecase` (domain.events) — the `Svc* → Api*` stream

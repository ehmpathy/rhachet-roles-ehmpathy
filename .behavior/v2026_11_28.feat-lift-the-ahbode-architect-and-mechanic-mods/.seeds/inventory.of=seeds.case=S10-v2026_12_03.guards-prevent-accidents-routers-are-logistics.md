# S10: guards prevent accidents; routers are logistical control

## .said
dedupe table is different to a structural uniquekey

this is also a convergence, since unique keys are structural, no?

and yeah, structural constraint enforcement is better than imperative constraint enforcement. but imperative guards are still good idempotent operators. they exist to ensure accidents dont happen.

thats the point

they're there to guard us from accidents - so we can fix structurally sooner

they're not there for flow control.

knawmean

and lets make it clear that guards are not routers; guards prevent accidents. routers are logistical control

so operational idempotency = the use of routers to prevent duplicate work, rather than structural constructs. knawmean?

lets enbrief some seaturtle surfschool examples of positive and negative, via appointment scheduler system

review with me

and enbrief the architectural terms of operational.router vs operational.guard

## .settled
- a dedupe table (seen ids, checked in code) is not a unique key; a unique-keyed record is structural
- a findsert backed by a unique key converges; it is structural
- structural enforcement is the floor; a guard on top of it stays welcome
- a guard prevents an accident and fails loud, so the structure gets fixed sooner; it is never flow control
- a router is logistical control: it picks a path among intended ones
- operational idempotency = a router that sends the repeat around the work, in place of a structural construct
- `operational.guard` and `operational.router` are architectural terms, with a surf-school lesson scheduler as the worked example

## .landed
| artifact | where |
|---|---|
| the rule, reworded on the router | `src/domain.roles/architect/briefs/practices/domain.operations/rule.forbid.operational-idempotency.md` (+ `.min`) |
| the objective, reworded on the router | `define.structural-idempotency.md` |
| the two terms | `define.operational.guard-vs-router.md`; `.agent/repo=.this/role=any/briefs/domain.terms/operational.guard-vs-router.md` |
| the examples | `define.structural-idempotency.demo.surf-school.md` |
| index and boot | `src/domain.roles/architect/briefs/practices/.readme.md`; `src/domain.roles/architect/boot.yml` |

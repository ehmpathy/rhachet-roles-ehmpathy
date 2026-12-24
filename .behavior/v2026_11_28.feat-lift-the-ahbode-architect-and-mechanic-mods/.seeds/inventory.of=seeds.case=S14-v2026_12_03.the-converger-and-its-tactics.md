# S14: the converger, and its tactics

## .said
sweet, so these seem like the fundamental patterns for how to translate? or are they one pattern? can we enbrief a catalog of the translation boundaries? and is translate overloaded here? also, is it a convergence operation? so the convergence boundaries? also, we should learn from the patterns used in prod and see whether our idealized shapes fit, or need to be repaired, or whether the prod patterns need upgraded instead. also, sounds like we need to prescribe what to do to eliminate race conditions.

wouldnt this be a leaf communicator? shell is overloaded

should we use `root + edge + leaf`?

and why dont we use the catalog of tactics inventory pattern?

also, we should evaluate more options against converge vs translate for the name of an operation which translates from declarative to imperative.

cause its a special kind of orchestrator

or it may even just be a communicator if the upstream is already equipped enough? except this isnt a pattern of transaction

this is a pattern of idempotency or declarative

how about transmuter? dont write till we agree on the convention

ok, converger operation? what is the fundamental we're trying to say here.

and whats the inventory of the briefs we're trying to describe

ok, so its a converger. i think thats the clearest

also, shouldnt this go into domain.operations/convergence?

and it should tie together uniformly both the industry fundamentals, our own domain operation grains, the tactics of how to create convergers and when and why, and examples. and declare the terms specific to the convergence operational core

and also tie in declarative idempotency vs imperative idempotency

and why are you saying pattern converger instead of tactic converger

lets review the different tactics of convergence that convergers can adopt

why do they all say .upstream = xyz. this is confused.

catalog.of=tactic.of=converger._.$dimension=$value._.xyz? or what

also, wheres the dimensional decomposition of the catalog first

and wheres the philosophy of why we aim to put convergers as close to the leafs as possible? also, how they intersect with adapter patterns?

need is a bit ambiguous. i like the direction here. also, the composition values seem a bit ambiguous; how do those relate to exids, unique keys, etc

lets enbrief all of this above. its looking great. then review the inventory with me

## .settled
- the operation that turns a declared end into steps is a **converger**; `edge`, `core`, `shell`, `translate`, and `transmuter` are not used
- a converger may be a communicator, where the upstream is equipped, or an orchestrator, where it is not
- its moves are **tactics**, in a catalog with a dimensional walk first; a filename segment that carries no choice is cut
- the cluster lives in `domain.operations/convergence/`
- the catalog ties the field's precedent, the house grains, when and why, examples, the terms (unique key, exid, idempotency key, primary key, ref), and declarative vs imperative idempotency
- convergers sit as close to the leaves as they can, with a stated reason and a floor; converger vs adapter is declared
- race cures are prescribed per composition
- prod shapes were read against the ideal: each side has a repair owed

## .landed
| artifact | where |
|---|---|
| the term | `src/domain.roles/architect/briefs/practices/domain.operations/convergence/define.converger.md` |
| the catalog root | `convergence/catalog.of=tactic.converger._.md` |
| eight tactics | `convergence/catalog.of=tactic.converger.facet=$facet.home=$home.tactic=$tactic.md` |
| four compositions in code | `convergence/catalog.of=tactic.converger._.example=$slug.md` |
| the philosophy | `convergence/philosophy.convergers-sit-nearest-the-leaves.md` |
| the cluster, moved | the objective, the four rules, the precedent philosophy, guard-vs-router, the surf-school demo: all under `convergence/` |
| retired | the howto and its three examples; the places brief |

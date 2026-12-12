# tactic.of=discovery.via=domain-priors.kind=analogies.brief=example.case=positive.contracts-as-insulators

the move of `tactic.of=discovery.via=domain-priors.kind=analogies.brief=guide`, run on one concept: a software contract. the output is `philosophy.contracts-insulate-complexity` and its lessons, in `domain.contracts`.

## step 1: the analog

a contract was already said to "insulate" complexity. the analog domains: electrical and thermal insulation.

the shared problem, in neutral words: *keep two sides apart, pass only what is chosen, and stay that way under load and over time.*

## steps 2 to 4: analog → general → ours

| fact of the analog (read from its page) | general claim | in software |
|---|---|---|
| no perfect insulator exists; a small current always leaks | no barrier is total; what is not measured is not bounded | every contract leaks; a caller leans on what it can observe. find the leak, declare what is not promised |
| past its breakdown voltage, an insulator conducts | a barrier works up to a rated load, then fails all at once | declare a contract's limits; refuse loud past them, never pass the load through |
| two paths are measured: through the air, and along the surface; a design must pass both | a barrier has an intended path and an incidental one; the incidental one is where it fails | a contract has declared fields, and observed behavior no one declared (order, error text, latency). audit both |
| galvanic isolation: no conduction path, yet a signal crosses by another medium; each side keeps its own ground | to pass a signal and block the rest, change its form at the barrier; share no frame of reference | translate at the boundary; a fact that needs the producer's context to be read is not fit to cross |
| a thermal bridge lowers the resistance of the whole wall | a barrier is as good as its weakest path | one path around a contract (a read of a peer's table, a deep import) defeats it |
| insulation life halves per 10 °C | a barrier decays, fastest where stress is highest | isolation erodes with each added field and flag; audit the busiest boundaries first |

## step 5: against the rules we had

| lesson | outcome |
|---|---|
| leakage · galvanic isolation | rules existed; each gained a why |
| thermal bridge | six rules each ban one side path; the lesson named the class: *a path between two components that does not pass through the contract* |
| creepage | rules graded the caller alone; the lesson added: an audit reports both paths |
| breakdown | **gap**: no rule asked a contract to declare its limits → `rule.require.declared-limits-on-contracts` |
| heat wear | **gap**: the audit had no trigger and no order → `rule.prefer.audit-the-busiest-boundaries-first` |

both new rules say that no found case backs them yet.

## step 6: where it parts

- more insulator surface is safer; more contract surface is more exposure. the word flips
- a thicker insulator is better; a smaller contract is better
- a thermal blanket blocks all flow; a contract passes one chosen flow. so galvanic isolation is the true analog
- an insulator is passive; a contract is kept by enforcement

## what the move earned

two rules, one named class, a second path to audit, and a why for a dozen rules. it also earned a layout: a line insulator **supports** and **separates**, which are the clusters `structure` and `isolation`.

## its limits, as run

every source was an encyclopedia or a trade page, and one passage came from a search result alone. the physics is textbook; the citations are secondary. `philosophy.contracts-insulate-complexity.vs=physical-insulation` grades each.

# philosophy.contracts-insulate-complexity

## .what

a good contract is an insulator. complexity sits on each side of it, and the contract stops that complexity at the line. what does cross is a small, chosen signal.

a contract does two jobs at once, as a line insulator on a power pole does: it **supports**, and it **separates**. what it promises across the line is its **guarantee**.

| job | the insulator | the contract | cluster |
|---|---|---|---|
| support | carries the weight of the wire | carries the load of its callers: rigid, the same tomorrow as today | `structure` |
| separate | lets no current through itself | lets no mechanics, policy, or use through itself | `isolation` |
| rate | is stamped with the voltage it withstands | declares what it promises, and what it does not | `guarantee` |

## .why insulate — three purposes

one act, three payoffs. each has its own brief, `philosophy.contracts-insulate-complexity.purpose=<slug>.md`:

| purpose | who gains | the stance | what excess surface costs |
|---|---|---|---|
| `simplicity` | the caller | insulate the internal complexity as far as it goes, so the caller thinks in one idea | a concept to learn, per caller |
| `evolvability` | the producer | what crosses, ossifies: each exposed concept is a promise kept for backward compatibility | a change that now needs a migration |
| `pit-of-success` | the domain's invariants | each option that crosses is rope; remove it, and the only moves left are correct | a wrong call that compiles |

`pit-of-success` is for the invariants, not the caller: a caller may want the rope (a flag that skips a check, a raw setter). the contract removes it anyway, since the rule it protects belongs to the domain.

the three agree on the move (expose less) and differ on the test. a surface that passes one can fail another: a flag may be simple to read and still be rope.

## .why rigid

a shape may vary over time: a domain object gains a field, a status gains a value. a contract may not bend. every caller leans on it, and a contract that flexes under one caller moves under all of them. so its form is fixed at the boundary: root facts, named enums, no flags (`define.invariant.boundary.carries-root-facts`).

rigid is not thick. the strongest insulator is the one with the least path across it.

## .why isolate

each side of a contract is free to change only what the other side cannot see. complexity that crosses is complexity both sides now own. so the default is closed, and each concept that crosses owes a proof (`define.invariant.contract.surface-implies-proof`).

## .what the older domain teaches

engineers built electrical and thermal insulation for a century before software. six of its facts carry over. each has a zoom-in that ties the fact to the rules that already enforce its lesson:

| the physical fact | the lesson | zoom-in |
|---|---|---|
| no perfect insulator exists; leakage is gradual | every contract leaks. find the leak, name what is not promised, expect callers to lean on what they can observe | `.lesson=leakage` |
| past its breakdown voltage, an insulator turns conductor | a contract has a rated load. past it, fail loud; never pass the load through | `.lesson=breakdown` |
| two paths are measured, through the air and along the surface; a design must pass both | a contract has a declared path (its fields) and a surface path (order, latency, error text, defaults). a caller can couple along the second while the first looks sound | `.lesson=creepage` |
| galvanic isolation permits no conduction path, yet information still crosses, by another medium | translate at the barrier. the fact crosses in the domain's words; the producer's mechanics never do | `.lesson=galvanic-isolation` |
| a thermal bridge is one path of least resistance, and it lowers the resistance of the whole wall | one side path (a shared table, a deep import, a shared lock key) defeats a contract that is sound everywhere else | `.lesson=thermal-bridge` |
| insulation loses life with heat and age | isolation decays where change is hottest. audit the busiest boundaries first, and again | `.lesson=heatwear` |

each zoom-in is `philosophy.contracts-insulate-complexity.lesson=<slug>.md`, beside this file.

## .where the metaphor ends

- a blanket blocks all flow. a contract must pass one chosen flow, so galvanic isolation is the true twin, never a blanket
- on a physical insulator, more surface is safer. on a contract, more surface is more exposure. "surface" here means what a caller can reach
- a physical insulator is passive. a contract is kept by enforcement: a type, a parse, a test

## .see also

- `philosophy.contracts-insulate-complexity.vs=physical-insulation` — each physical fact, quoted from its page, graded, and weighed
- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy]` — the thesis of hermetic components
- `philosophy.domain-as-a-garden.[philosophy]` — the same components, seen for how they recompose

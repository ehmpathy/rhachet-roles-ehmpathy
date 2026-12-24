# philosophy.contracts-insulate-complexity.vs=physical-insulation

how the metaphor of `philosophy.contracts-insulate-complexity` stands against the domain it borrows from: electrical and thermal insulation. each fact was read from its page through a browser session. a quote is trimmed with "…" where a word in it trips this repo's term hooks; no trim changes the claim.

| grade | means |
|---|---|
| ✅ | read from a standards body's or publisher's own page |
| 🟡 | read from an encyclopedia or a trade site — hedge before you cite |

every source below is 🟡. the physics is textbook; the pages are secondary.

## .the facts

| # | fact | passage read | source |
|---|---|---|---|
| 1 | an insulator supports and separates | "insulators are used in electrical equipment to support and separate electrical conductors without … current through themselves"; on a line, "they support the weight of the suspended wires" | wikipedia, insulator (electricity) |
| 2 | none is perfect | "a perfect insulator does not exist" | same |
| 3 | leakage is gradual | "the gradual transfer of electrical energy across a boundary normally viewed as" an insulator | wikipedia, leakage (electronics) |
| 4 | breakdown is a threshold | "all insulators become electrically conductive when a sufficiently large voltage is applied"; breakdown voltage is "the minimum voltage that causes a portion of an insulator to experience electrical breakdown and become electrically conductive" | wikipedia, insulator (electricity) · breakdown voltage |
| 5 | two paths, both must pass | "clearance is the air gap. creepage is the surface path"; "a product can have adequate air clearance and still fail in service if the creepage distance … is too short" | two trade guides on creepage and clearance (addresses in the route appendix) |
| 6 | the surface path fouls over time | the creepage path is the one "that surface contamination, moisture, and … follow over time"; a ridged ceramic shape "increases the surface distance along which electrical leakage could occur" | same · wikipedia, insulator (electricity) |
| 7 | isolation still lets a signal cross | "no direct conduction path is permitted. energy or information can still be exchanged between the sections by other means"; used "where two or more electric circuits must communicate, but their grounds may be at different potentials" | wikipedia, galvanic isolation |
| 8 | one bridge lowers the whole | a thermal bridge has "higher thermal conductivity", is "a path of least resistance for heat transfer", and gives "an overall reduction in thermal resistance of the object" | wikipedia, thermal bridge |
| 9 | resistance is a rated number that degrades | "the higher the R-value, the greater the … effectiveness"; it "also depends on temperature, …, and moisture accumulation" | us department of energy, from the search result alone: the page itself did not load |
| 10 | life halves with heat | "life halves for every 10 °C rise in average insulation temperature" | a trade calculator page that cites siemens and ieee c57 |

## .converge and contrast

| # | carries over as | already enforced by | gap |
|---|---|---|---|
| 1 | the clusters `structure` (support) and `isolation` (separate); `guarantee` is the stamp of what it withstands | the layout of `domain.contracts` | none |
| 2 · 3 | every contract leaks; callers lean on what they observe | `define.constraint.kind=guarantee` (list the exclusions) · `rule.forbid.leaky-abstractions` · `howto.audit-a-contract-surface` | none |
| 4 | a rated load, and a loud failure past it | `rule.require.failfast` covers the failure | the rated load itself: filled by `rule.require.declared-limits-on-contracts` |
| 5 · 6 | a declared path and a surface path; the second fouls with time | `rule.forbid.multiplicative-composition` (a lean on undeclared order, error text, default, side effect) | partial: that rule grades the caller. none asks the producer to keep its surface path short |
| 7 | translate at the barrier; each side keeps its own ground | `rule.forbid.internal-mechanics-in-cross-service-contracts` · `rule.require.narrow-contracts` · `rule.require.native-terms-per-bounded-context` | none |
| 8 | one side path defeats the contract | `rule.forbid.writes-into-a-peer-domain` · `rule.forbid.multiplicative-composition` · `rule.require.hermetic-subdomains` (deep exports) | none; three rules, no one name for the class |
| 9 · 10 | isolation decays under change and time | `howto.audit-a-contract-surface` | cadence: filled by `rule.prefer.audit-the-busiest-boundaries-first` |

## .where it parts

| the physical domain | the contract | so |
|---|---|---|
| a thermal blanket blocks all flow | a contract passes one chosen flow | read fact 7, not fact 9, as the core twin |
| more creepage surface is safer | more contract surface is more exposure | the word "surface" flips; do not carry "ridges" over |
| thicker is better | smaller is better | carry over resistance, never thickness |
| an insulator is passive | a contract is enforced | each lesson owes an enforcement, or it is a slogan |
| a puncture is found by test voltage | a leak is found by audit, or by a caller's break | no proof test exists for a contract; the nearest is a blackbox acceptance test |

## .see also

- `philosophy.contracts-insulate-complexity` — the claim this weighs
- `ref.converger.precedents` (domain.operations) — the same form, for convergence

# rule.always.ask-whether-before-who

## .what

when a fact seems to need a home in a second component, ask first **whether it should cross at
all**, and only then **who owns it**. the first question usually ends the inquiry: the fact stays
where it was born.

## .why — the frame presumes the crossover

every boundary call tends to arrive framed as an ownership question: "where does cohort membership
live?", "who owns the rental price estimate?", "which service keeps the card on file?". each option
list offers homes A, B, and C. none offers "nowhere else; it stays in".

that frame presumes the fact will cross. once you ask "who should keep it?", some service will be
chosen, and a contract will open to reach it. a reviewer must then break the frame by hand, one
boundary call at a time.

the root causes, named so they do not recur:

1. **the frame.** a design's option list asks "where does X live?" — never "does X leave its
   component?"
2. **the subject heuristic.** "it is about the surfer, so the surfer service owns it" feels like a
   principle and is only a habit
3. **the local optimum.** each guess saves a hop or a cycle now, and the cost of the contract
   lands later, out of sight
4. **the absent brief.** the law was not loaded at the moment of a boundary call

each cause has its fix: this rule fixes the frame; `rule.require.model-facts-as-commitments` fixes
the subject heuristic; `rule.forbid.unproven-contract-surface` prices the local optimum;
`philosophy.composable-isolated-lowtrust-contract-components` fixes the absent brief: it states the
law at the moment of a boundary call.

## .the order

1. **whether** — can the consumer meet its requirement if this fact stays in its home?
   (often: yes, from its own data, or from a smaller fact)
2. **what** — if it must cross, what is the smallest fact that serves?
3. **who** — only now: who makes the commitment the fact records, and so who answers for it?
4. **shape** — last: names, types, call direction

## .it fires on inherited crossovers too

the order binds every crossover in the artifact, not only a new one. a crossover that an earlier
round built is re-asked "whether" each time the premise under it flips
(`rule.always.cure-the-premise-not-the-instance`).

and shape never answers "whether". "the call runs one way", "the name passes", "the type is an enum"
each grade a crossover that already exists; none of them is a reason for it to exist.

examples:

- `rule.always.ask-whether-before-who.example=negative.a-use-report-kept-after-its-premise-flipped.md` — a use report kept because "calls run one way"
- `rule.always.ask-whether-before-who.example=positive.the-whether-question-deletes-a-use-report.md` — the whether question, asked, deletes the call

## .enforcement

- a boundary call in a design whose options are all homes, with no "stays in" option =
  **blocker**
- an ownership verdict reached before the whether question was asked and answered = **blocker**
- call direction, name, or type cited as the reason a crossover exists = **blocker**
- an inherited crossover left in place after its premise flipped, with no whether on record =
  **blocker**

## .see also

- `philosophy.composable-isolated-lowtrust-contract-components.[philosophy].md`
- `rule.require.model-facts-as-commitments`
- `howto.audit-a-contract-surface`
- `philosophy.contracts-insulate-complexity.lesson=heatwear` (domain.contracts) — isolation decays one added field at a time; this is the check at the moment a fact is about to cross
- `rule.require.decision-decomposition` (domain.abstractions): who homes a decision, after whether it crosses

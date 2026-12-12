# tactic.of=discovery.via=domain-priors.kind=analogies.brief=guide

## .what

learn about a concept from a **different** domain that solved the same problem, in the real world, over a long time. the lesson crosses by analogy: find the pattern the two domains share, generalize it, and apply it. three steps: **analog → general → ours**.

one of the two kinds of `tactic.of=discovery.via=domain-priors`; its root compares them. look for precedents first: an analogy is for what the precedents do not answer, or to see the concept from outside.

## .when

- a concept is named by a metaphor (a contract "insulates", a queue "buffers", a cache "goes stale")
- a concept has rules that feel right and no declared why
- you suspect a gap in a rule set and cannot name it

## .the steps

1. **name the analog.** which real domain solves the same problem, in matter or in practice? write the shared problem in one line, with no word from either domain
2. **collect its facts.** read the analog's own pages; never recall them. take the facts its practitioners design around: its limits, its failure modes, its measurements, its inspection habits. record each with its passage and its source, graded
3. **generalize each fact.** reword it with no word from the analog. this is the symmetric pattern: a claim true on both sides. a fact that cannot be reworded that way does not carry over
4. **apply it.** reword the general claim in our domain's terms, with one illustration
5. **check it against the rules you have.** for each lesson: which rule already enforces it? three outcomes:
   - a rule exists → cite it; the lesson gives that rule a why
   - several rules each cover a part → the lesson names the class they share
   - no rule → a gap. write the rule, and say that no found case backs it yet
6. **mark where it parts.** list each place the analog misleads. an analogy carried past its bound does more harm than none

## .the tests

- **the general claim stands alone.** strip both domains' words; a true sentence is left
- **the symmetry runs both ways.** the general claim predicts a fact of the analog as well as one of ours
- **it found a gap, or a name.** an analog that only repeats what the rules already say has earned a why, not a rule
- **it has a "where it parts" list.** no list → you have not looked for the bound
- **every fact has a source read from its page**

## .the hazards

| hazard | the cure |
|---|---|
| a word carries over and its sense flips (more insulator surface is safer; more contract surface is not) | step 6: name each flip |
| the analog is picked for its sound, not its problem | step 1: the shared problem, in neutral words |
| a rule is written from the analogy alone and passed off as proven | step 5: say that no found case backs it |
| facts recalled, not read | step 2: the passage and its source |
| an analogy used where a precedent exists | look for precedents first |

## .see also

- `tactic.of=discovery.via=domain-priors.kind=analogies.brief=example.case=positive.contracts-as-insulators` — the move, run once
- `tactic.of=discovery.via=domain-priors.kind=precedents.brief=guide` — the peer move
- `def.domain-discovery` — the parent idea: the ground truth is the real world. this move points that instinct at a neighbour domain
- `howto.domain-discovery` — the moves for objects and terms
- `ref.domain-discovery.fundamentals` — the canon; several of its methods (five whys, morphological analysis) were themselves lifted from other domains

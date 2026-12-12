# howto.discover-via-an-older-domain

## .what

when a software concept has a twin in an older, real-world discipline, mine that discipline for its lessons. engineers there paid for each lesson with a century of failures. three steps: **physical → general → software**.

a discovery move, beside those of `howto.domain-discovery`. it discovers lessons and rules about a concept, where the other moves discover its objects and terms.

## .when

- a concept is named by a metaphor (a contract "insulates", a queue "buffers", a cache "goes stale")
- a concept has rules that feel right and no declared why
- you suspect a gap in a rule set and cannot name it

## .the steps

1. **name the twin.** which older discipline solves the same problem in matter? write the shared problem in one line, with no word from either domain
2. **collect its facts.** read the discipline's own pages; never recall them. take the facts its engineers design around: its limits, its failure modes, its measurements, its inspection habits. record each with its passage and its source, graded (`ref.converger.precedents` shows the form)
3. **generalize each fact.** reword it with no word from the physical domain. a fact that cannot be reworded that way does not carry over
4. **apply it.** reword the general claim in software terms, with one illustration
5. **check it against the rules you have.** for each lesson: which rule already enforces it? three outcomes:
   - a rule exists → cite it; the lesson gives that rule a why
   - several rules each cover a part → the lesson names the class they share
   - no rule → a gap. write the rule, and say that no found case backs it yet
6. **mark where it parts.** list each place the twin misleads. a metaphor carried past its bound does more harm than none

## .the tests

- **the general claim stands alone.** strip both domains' words; a true sentence is left
- **it found a gap, or a name.** a twin that only repeats what the rules already say has earned a why, not a rule
- **it has a "where it parts" list.** no list → you have not looked for the bound
- **every fact has a source read from its page**

## .the hazards

| hazard | the cure |
|---|---|
| a word carries over and its sense flips (more insulator surface is safer; more contract surface is not) | step 6: name each flip |
| the twin is picked for its sound, not its problem | step 1: the shared problem, in neutral words |
| a rule is written from the metaphor alone and passed off as proven | step 5: say that no found case backs it |
| facts recalled, not read | step 2: the passage and its source |

## .see also

- `howto.discover-via-an-older-domain.example=positive.contracts-as-insulators` — the move, run once
- `howto.domain-discovery` — the moves for objects and terms
- `ref.converger.precedents` (domain.operations) — the nearest neighbour: precedents from within software, converged and contrasted
- `def.dimensional-decomposition.history.morphological-analysis` — another method lifted from an older discipline

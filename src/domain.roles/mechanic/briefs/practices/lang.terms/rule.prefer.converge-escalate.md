# rule.prefer.converge-escalate

## .what

when you say what a re-run of an operation does to its effect, sort it as **converge** or **escalate**:

- `converge` — each run drives toward one declared end; a re-run finds it reached and adds no effect
- `escalate` — each run applies its step again, on top of the last; a re-run stacks one more effect

## .why

- **it names the trait that decides retry safety.** a reader who sees `converges` knows a replay, a duplicate, or a reorder is benign; `escalates` warns that each one stacks
- **the rival pairs blur it:**
  - `idempotent` / `non-idempotent` — a negation, not a name; says what the operation lacks, never what it does instead
  - `safe` / `unsafe` — overloaded: http safe methods, thread safety, type safety
  - `converge` / `diverge` — `diverge` implies two paths that split from one origin; a stacked effect has no second path
  - `converge` / `accumulate` — length 8 / 10; `accumulate` reads as a neutral sum, not a hazard
- **the pair is symmetric**: one length (8 / 8) (`rule.prefer.symmetric-term-pairs`, architect)

## .how

| verdict | the operation | example |
|---|---|---|
| converge | declares an end: the input names the target, compared with the extant record | `setSeats({ count: 12 })` |
| escalate | applies a step: the input names a delta from the current value | `addSeats({ count: 2 })` |

an operation that converges only because of an adhoc guard (a dedupe table, an "already ran" flag) still escalates at its core; its idempotency is operational, not structural (`define.structural-idempotency`, architect). say so.

## .scope

operations, mutations, handlers, jobs, scripts — whatever a retry, replay, or duplicate delivery can re-run.

`escalate` here names what a re-run does to an effect. it is not the driver's escalation of a question to a human; where both could be read, qualify it: "the operation escalates" vs "the driver escalates to a human".

## .enforcement

- `idempotent` / `non-idempotent`, `safe` / `unsafe`, or `converge` / `diverge` where converge/escalate fits = **nitpick**
- an operation called convergent whose core applies a step = **nitpick**

## .etymology

- **converge**, latin *con-* (together) + *vergere* (to incline): lines that bend toward one point. each run bends toward the one declared end
- **escalate**, from *escalade*, latin *scala* (ladder): to climb rung by rung. each re-run climbs one more rung of effect

## .evidence

### the dimensional walk

| axis | values |
|---|---|
| does it name what a re-run does? | yes (converge/escalate) · no, it negates (idempotent/non-idempotent) |
| does a term collide with an extant sense? | partly (escalate: a driver's escalation to a human, qualified by its subject) · yes (safe: http, thread, type) |
| does it imply a split from one origin? | no (escalate) · yes (diverge) |
| symmetric length? | yes, 8 / 8 (converge/escalate) · no (converge/accumulate 8 / 10) |

### precedent

- [cfengine](https://en.wikipedia.org/wiki/CFEngine): burgess "developed the notion of convergent operators, which remains a core of cfengine" — the word, in this sense, from configuration management
- [kubernetes api conventions](https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md): "the system's behavior is *level-based* rather than *edge-based*" — the level converges; each edge, re-applied, stacks
- the full precedent, each source read from its page: `philosophy.declarative-converges-imperative-escalates.[philosophy]` (architect)

## .see also

- `catalog.of=term-pair.term=converge` — the two pairs of `converge`, and the axis each sits on
- `rule.prefer.converge-contrast` — the other pair of `converge`, on an orthogonal axis
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` (architect) — why declared ends converge
- `rule.require.declarative-convergence` · `rule.forbid.imperative-escalations` (architect) — the rules this pair names

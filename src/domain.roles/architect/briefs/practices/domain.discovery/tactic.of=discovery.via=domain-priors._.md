# tactic.of=discovery.via=domain-priors

## .what

discover lessons and rules about a concept from what others already learned. a **prior** is knowledge that stood before you looked: someone paid for it, and you pay a read.

a discovery tactic, beside the moves of `howto.domain-discovery`. those find a domain's objects and terms; this finds what is already known about a concept.

## .the two kinds

| kind | the source | how the lesson crosses | strength |
|---|---|---|---|
| `precedents` | what folks already learned about **this same** domain | directly: converge with it, or contrast and say why | stronger: no translation |
| `analogies` | what folks learned about **another** real domain, over time | by analogy: through a generalized, symmetric pattern | weaker: true only as far as the pattern reaches |

## .which, and in what order

1. **precedents first.** a precedent speaks of the same problem in the same domain
2. **analogies for what is left**: a question the precedents do not answer, a rule with no declared why, a gap you sense and cannot name; or to see the concept from outside

an analogy used where a precedent exists is a defect: it trades direct evidence for a likeness.

## .what both owe

- every fact read from its page, with its passage and a graded source; never recalled
- the contrast, not only the agreement: who chose otherwise, or where the likeness ends
- a check against the rules you already have: a why for an extant rule, a name for a class, or a gap
- a rule drawn from a prior alone says that no found case backs it yet

## .the files

```
tactic.of=discovery.via=domain-priors._.md                                                    # this root
tactic.of=discovery.via=domain-priors.kind=<kind>.brief=guide.md                              # how to run that kind
tactic.of=discovery.via=domain-priors.kind=<kind>.brief=example.case=<polarity>.<slug>.md     # one run of it
```

| kind | guide | examples |
|---|---|---|
| `precedents` | `…kind=precedents.brief=guide` | `ref.converger.precedents` (domain.operations/convergence): who else converges, who contrasts, what is ours |
| `analogies` | `…kind=analogies.brief=guide` | `…kind=analogies.brief=example.case=positive.contracts-as-insulators` |

## .see also

- `def.domain-discovery` — the parent idea: the ground truth is the real world
- `howto.domain-discovery` — the moves for objects and terms
- `ref.domain-discovery.fundamentals` — the priors behind the discovery moves themselves

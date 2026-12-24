# rule.forbid.shoehorned-briefs

## .what

never add a new concept to a brief that defines another concept. a brief owns one concept. a new concept that relates to it gets a brief of its own, which extends the first by citation.

the first brief is not mutated. it does not gain a section, a table, or a "what this is not" paragraph for the newcomer.

## .why

- **one concept, one home** — a reader who opens `define.domain-operation-grains` wants grains. a section on convergers there is a second definition of a term that already has a brief
- **two copies drift** — the newcomer's own brief changes; the paragraph in the older brief does not
- **the older brief is settled** — it was reviewed for what it says. a later edit rides in with no review of its own
- **dependence points one way** — the new concept depends on the old one, never the reverse. grains stand with no knowledge of convergers

## .the test

> does this edit teach the brief's own concept, or a different one that touches it?

- its own → edit the brief
- a different one → the other concept's brief carries the relation, and cites this one

## .how

| the pull | do this |
|---|---|
| "this brief should say how X relates to it" | a crossref brief of its own: `define.X.vs=<this concept>.md`. it defines neither term, and declares only the relation |
| "a reader of this brief will not find X" | list X in the index (`practices/.readme.md`), not in the brief |
| a worked case for a howto or rule | an `.example=` file beside it, never a section inside it |
| a second case that fits an example file "while we are here" | a second `.example=` file. one case per file, named for that case |

a crossref is not a section of either side. a section in X's own brief is still a shoehorn: X's brief then defines X, and also classifies X against a second concept.

## .examples

### 👎 shoehorned, into the older brief

a section `.what a grain is not`, added to `define.domain-operation-grains`, with a table of two other axes (converger, adapter).

### 👎 shoehorned, into the newer brief

sections `.converger vs the grains` and `.converger vs adapter` inside `define.converger`.

### 👎 shoehorned, into an example

a payments-customer case added as a section of `.example=role-via-get-then-set`, since "it is the same composition". a reader who seeks the customer case cannot find it by name.

### 👍 extended

```
define.domain-operation-grains.md     # the grains; unchanged
define.converger.md                   # the term alone
define.converger.vs=grains.md         # the relation: grain × converger
define.converger.vs=adapter.md        # the relation: shape vs semantics
```

## .enforcement

- a section added to brief A that defines or classifies concept B, where B has or merits its own brief = **blocker**
- a relation of two concepts written as a section of either one's brief, not as a crossref brief = **blocker**
- a worked case written inside a howto or rule, not in an `.example=` file = **blocker**
- two cases in one `.example=` file = **blocker**
- a see-also line added to a settled brief only to point at a newer one = **nitpick**

## .see also

- `rule.require.timeless-lessons` (learner) — a demo belongs in its own `example=` file
- `rule.avoid.unitemized-constraints` (architect) — one home per declaration

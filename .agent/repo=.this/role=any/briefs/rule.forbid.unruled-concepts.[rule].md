# rule.forbid.unruled-concepts

## .what

no important concept of a role lives only in a philosophy, a definition, a catalog, or a howto. each one is also declared as a `rule.require.*` or `rule.forbid.*` file (or `prefer` / `avoid`, where the grade is nitpick), thorough enough that a reviewer can apply it with no other brief in view.

## .why

- a peer reviewer loads rule files, whether or not they boot into the enrolled clone. a concept with no rule file is one no reviewer checks
- a reviewer on a small brain does not derive a rule from a philosophy. it compares a diff against a declared violation, a test, and a grade. give it those, in one file
- a philosophy persuades; a rule bites. a concept that only persuades is kept by the clones who agree with it, on the days they recall it
- the enrolled clone and the reviewer are two readers with two paths in: the catalog at `say` serves the first (`rule.require.say-catalog-per-concept-cluster`), the rule file serves the second. a concept needs both

## .what counts as important

a concept is important when a break of it would be raised in review: it changes a contract, a boundary, a name, an owner, or an invariant. a term's etymology, a precedent, and a history are not.

## .what a thorough rule carries

| part | why the reviewer needs it |
|---|---|
| `.what`, one claim, imperative | the line it applies |
| the smell: what a violation looks like in a diff | what it looks for |
| the test: one question with a yes or no answer | how it decides a close case |
| the cure: what to reach for in its place | what it tells the author |
| `.enforcement`: blocker or nitpick, per case | the grade it reports |
| an example, from a found case | the pattern, shown once |

the rule stands alone: it may cite its philosophy for the why, never for the claim.

## .the test

*for this concept, which rule file would a reviewer cite to block a diff that breaks it?* no file to name → the concept is unruled.

## .how

1. on each new philosophy, definition, or catalog: list the claims a diff could break
2. for each, name the rule that enforces it, or write one. prefer the forbid pole (`rule.require.forbid-pole-on-boot-choice`)
3. cite those rules from the concept's brief, so the path from concept to rule is one hop
4. a claim with no found violation yet still gets its rule; say in a `.note` that no case is recorded

## .enforcement

- an important concept with no `rule.*` file that a reviewer can cite = **blocker**
- a rule that needs a second brief open to be applied (no smell, no test, or no grade of its own) = **blocker**
- a concept brief that does not cite the rules that enforce it = **nitpick**

## .see also

- `rule.require.say-catalog-per-concept-cluster.[rule]` — the enrolled clone's path to the same concept
- `rule.require.forbid-pole-on-boot-choice.[rule]` — which pole to write first

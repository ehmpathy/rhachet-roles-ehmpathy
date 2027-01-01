# domain.term: collapse

term.chosen   = collapse
term.kind     = verb
term.boundary = design

## .what

to reduce a design by elimination, then by constraint, before any part is added: climb disown → eliminate → reuse → constrain → add, and stop at the first rung that works.

## .etymology

- the mechanic role already sanctions "collapse" as the word for "reduce redundancy", in the briefs that ban the vague terms for that sense (`rule.forbid.term=normalize`, `rule.forbid.term=fold`). this term reuses that sanction, in the same sense, for designs
- chosen over `simplify`, which asks for few lines; a collapse asks for few cases, and a dense one-liner with five flags is not collapsed

## .refs

- `src/domain.roles/architect/briefs/practices/rule.require.complexity-collapse.md`
- `src/domain.roles/architect/briefs/practices/rule.forbid.complexity-expansion.md` — the forbid peer

## .evidence

the role already owns each rung under its own rule: `multiplicative-composition` (disown), `fewer-paths-via-idempotency` and `solve-at-cause` (eliminate), `constraints-shrink-the-space` (constrain). no rule says which comes first, or that add comes last. `collapse` names that order: a design is pressed down through the rungs before it is built up.

# catalog.of=decomposition-rules

an index of operation-graph rules: the seven lessons from one defect, an asymmetric, redundant op
set (a cost per lesson, in a surf school) that every reviewer passed, one layer of why per rule.
read the one whose layer you stand on. the check that enforces them: `rhx domain.operations.lint`.

| layer | the gap | rule |
|---|---|---|
| 1 | each op graded alone | `rule.require.grade-names-against-their-set-and-callers` |
| 2 | one twin qualified, its peer bare | `rule.require.symmetric-qualifier-sets` |
| 3 | a step of a fact exposed as an op | `rule.forbid.public-steps-of-a-fact` |
| 4 | one computation in two homes | `rule.require.one-home-per-computation` |
| 5 | the fact graph never written down | `rule.require.facts-table-in-blueprints` — declared below |
| 6 | name friction answered with a rename | `rule.always.check-the-shape-before-a-second-rename` |
| 7 | a catch taught only in words | `rule.require.crystallize-rules-into-checks` — declared below |

also: `rule.forbid.overloaded-terms` (a word with many senses) · `rule.always.audit-every-name-on-the-first-name-defect` (the sweep that opens on the shape).

## layer 5 — rule.require.facts-table-in-blueprints

a blueprint that declares operations carries a `## facts` table: one entry per derived fact, with
its one op, that op's inputs, the basis it rests on, and its readers. each op the table names
appears elsewhere in the blueprint too.

- why: layers 2–4 are defects between ops. without the table, no reader and no lint can see the
  graph they live in
- enforcement: a blueprint with no `## facts` table = **blocker**; a table entry whose op the rest
  of the set never names (stale) = **blocker**
- tool: `rhx domain.operations.lint` (the facts-table flag and its stale-entry flag)

## layer 7 — rule.require.crystallize-rules-into-checks

a catch a reviewer has to make twice becomes a deterministic check — a lint flag, a hook, or a
test — with a clamp that goes red without the check and green with it.

- why: a rule taught only in words passes whenever the reader is tired; a check runs every round
  for free. `rhx domain.operations.lint` is this layer applied to layers 2–5
- enforcement: the same catch made by hand a second time, with no check in place and none caught
  as a followup = **blocker**
- see: `rule.require.clamp-edge-cases` (mechanic) — the clamp a check owes

---

written by human + beaver 🦫

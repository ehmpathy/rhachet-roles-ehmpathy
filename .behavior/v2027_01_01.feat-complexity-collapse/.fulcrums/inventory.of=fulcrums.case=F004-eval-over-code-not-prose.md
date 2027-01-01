---
rework: clean
revoke: two-way
---
# F004 — eval the rules over code; trust inclusion for prose blueprints

- fork: the done-when says "a design". the eval harness writes each case to one `code.ts` and reviews that. a prose blueprint (`3.3.1.blueprint.*.yield.md`) is the more common design in a route. eval over code only, or extend the harness to review a `.md`
- taken: code only. a part that serves no promise, or an add with no rung line, has the same shape in code or prose; and a route's blueprint peer review already loads every rule through its `--rules '.agent/**/rule.*.md'` glob (`howto.create-routes`, the example guard), so the rules reach the prose seat with no new wire
- rework: clean — a harness option for the fixture's extension is one parameter, if a prose miss is ever seen
- revoke: two-way — internal eval harness
- confidence: 75%, low since no eval proves the prose seat; the claim rests on shape parity and glob inclusion
- where: `src/domain.roles/.evals/rubric/runRubricReview.ts` (fixture `code.ts`)
- verdict: null

---
rework: clean
revoke: two-way
---
# F005 — migrate the eval harness for this rubric, leave the other rubrics

- fork: the eval harness fails against bhrain 0.46.0, the installed version, from a dependency bump this route did not make. migrate the harness in this pull, revert the bump, or ship the cases unrun
- taken: migrate the one path this rubric needs, so the done-when of #1935 is proven by a run: `--focus push --diffs since-staged --join union`, a scratch dir git does not ignore, the concerns read back from `--output`, and the judge brain `openrouter/deepseek/flash` in the six `arch-hazards-maintenance` cases. result: 6/6 passed. the bump stays unstaged. each other rubric's cases still name `fireworks/deepseek/v4-pro`, absent from the atoms rhachet 1.56.0 lists, and wait on `.cascades/CL002`
- rework: clean — the judge brain is one line per case
- revoke: two-way — internal eval harness and fixtures
- confidence: 75%, low since the judge brain differs from the one the other cases name, and the cases were tuned to the shape the judge reads
- where: `src/domain.roles/.evals/rubric/runRubricReview.ts`, `src/domain.roles/.evals/cases/arch-hazards-maintenance/*.yml`, `.cascades/CL002`
- verdict: null

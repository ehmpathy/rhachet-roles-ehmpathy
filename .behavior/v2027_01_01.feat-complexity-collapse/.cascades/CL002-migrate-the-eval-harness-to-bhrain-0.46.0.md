---
from: self
repo: ehmpathy/rhachet-roles-ehmpathy
task: null
hazardous: no
pointless: no
bothersome: no
---
# what is owed

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

- where: `src/domain.roles/.evals/rubric/runRubricReview.ts`, against bhrain 0.46.0 (the installed version, from a dependency bump that #1935 does not own)
- why not here: the migration is its own change, with its own eval rerun, and it ships only if the bump ships
- the shape: the harness passed `--mode push`; 0.46.0 reads `--mode` as the dispatcher's plan|hard|soft, and moves push/pull to `--focus`. this route moved `runRubricReview.ts` to `--focus push --diffs since-staged --join union` and to a scratch dir that git does not ignore (`review-eval.scratch/`). the evaluator brain `fireworks/deepseek/v4-pro`, named by every case file, is absent from the atoms rhachet 1.56.0 lists; this route moved the six `arch-hazards-maintenance` cases to `openrouter/deepseek/flash`. each other rubric's cases still name the absent brain
- also: `rhx review.eval` cannot pass `--role`, which rhachet claims for itself. `.evals/cli.ts` now infers the role from the rubric's skill

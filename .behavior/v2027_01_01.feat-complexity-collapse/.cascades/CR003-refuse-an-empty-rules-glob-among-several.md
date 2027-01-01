---
from: self
repo: ehmpathy/rhachet-roles-bhrain
task: null
---
# what is owed

🟡 this text will be public, and what is sent cannot be taken back. never a private fact.

- where: `src/domain.operations/review/stepReview.ts` — the gate `ruleGlobs.length > 0 && ruleFiles.length === 0` (dist line 119 in 0.46.0)
- why not here: another repo
- the defect: the gate refuses only when every `--rules` glob is empty. a caller that passes several globs, one of them stale, gets a review that silently omits that rule. a rubric skill with hardcoded rule paths is exactly that caller: a stale build drops a rule and the review reports clean
- the shape: refuse per glob — any `--rules` glob that matches no file refuses with `--rules glob found nada`, named, unless `--optional rules`. the extant `asRulesGlobEmptyRefusalLines` already renders the glob list

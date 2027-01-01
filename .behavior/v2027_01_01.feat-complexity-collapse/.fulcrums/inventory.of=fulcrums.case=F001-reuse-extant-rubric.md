---
rework: clean
revoke: two-way
---
# F001 — reuse `arch-hazards-maintenance` over a new rubric

- fork: add both rules to the extant rubric, or mint `arch-complexity-collapse` with its own skill and yml entry
- taken: reuse. the rubric's purpose (workarounds, hazards from upkeep) is the nearest kin; `solve-at-cause` already sits in it. the rule under ship says reuse before add
- rework: clean — a move of two `--rules` lines and four yaml files to a new dir
- revoke: two-way — internal rubric, no consumer contract
- confidence: 80%, low since a dedicated rubric would give a clean eval signal per rule
- where: `src/domain.roles/architect/skills/review/review.rubric=arch-hazards-maintenance.sh`, `briefs/reviews/rubrics.yml`
- verdict: null

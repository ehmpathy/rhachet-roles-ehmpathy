---
rework: clean
revoke: two-way
---
# F002 — add to both rule lists; leave their drift

- fork: the skill hardcodes solve-at-cause + two ubiqlang rules; `rubrics.yml` lists solve-at-cause + orchestrators + decode-friction + magic-values. reconcile now, or add the two new rules to each and leave the drift
- taken: add to each, leave the drift. a reconcile changes which rules the extant `magic-string` / `enum-constant` cases review under, outside this issue's one pull
- rework: clean — a later reconcile is two list edits
- revoke: two-way
- confidence: 85%, low since the drift sits in a file this work touches (scouts-honor)
- where: same as F001. owed: `.cascades/CL001-reconcile-arch-hazards-maintenance-rule-lists.md`
- verdict: null

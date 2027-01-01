---
rework: clean
revoke: two-way
disputes: ergo-friction-hazards/i001/blocker.3
confidence: 80%
verdict: null
---
# F008 — a stale build that drops a rule path is bhrain's to refuse

- fork: the review asks a file-exists guard in the rubric skill, since a stale `dist/` drops the two new `--rules` paths in silence
- taken: dispute. the refusal of a rule glob that matches no file sits in bhrain, and the same silent drop is true of every rule glob of every rubric. a guard in this one skill covers one of many, and the climb says to disown before an add. the eval runs after `npm run build`, and its 6/6 result shows the paths load
- reachable: yes, on a stale `dist/`
- rational: no, as a defect of this change. the build runs before the eval, and the eval case is red on a stale build
- relevant: no. the class is bhrain's
- baseless: no. the silent drop was read in `stepReview.js:119`, and the eval showed both rules named in the review's output
- reckless: no. a wrong dispute costs a red eval that names the build
- orphaned: no. `.cascades/CR003-refuse-an-empty-rules-glob-among-several.md`
- rework: clean — one guard, if bhrain never lands the refusal
- revoke: two-way
- where: `src/domain.roles/architect/skills/review/review.rubric=arch-hazards-maintenance.sh`

---
rework: clean
revoke: two-way
disputes: arch-hazards-behavior/i003/nitpick.6
confidence: 85%
verdict: null
---
# F011 — a stale dist that drops a rule glob is bhrain's to refuse

- fork: the review says the rubric can run with the two new rules absent, since bhrain drops a stale `--rules` glob in silence when another glob still matches
- taken: dispute, as F008. the refusal of a partial rule set belongs to the reviewer skill in bhrain, so a guard in this rubric would copy a check that a fix there removes. the eval that ran in this pull loaded both rules and scored 6/6, which is the proof that they reached the reviewer
- reachable: yes, on a stale dist
- rational: no. the build that links the rules runs before any review, and the boot budget test reads the same two files and failed when they were absent
- relevant: no. the promise of this rubric is to grade with the rules it names, and the check of that sits in the reviewer that loads them
- baseless: no. the eval run and the boot budget test were read
- reckless: no. a miss means one review that grades with fewer rules, and the next run shows it
- orphaned: no. none, the refusal is bhrain's, and F008 names it
- rework: clean
- revoke: two-way
- where: `src/domain.roles/architect/skills/review/review.rubric=arch-hazards-maintenance.sh`

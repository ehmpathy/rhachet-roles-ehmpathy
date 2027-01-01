---
rework: clean
revoke: two-way
disputes: enroll-impl-arch-defects/i004/blocker.4
confidence: 85%
verdict: null
---
# F015 — the rubric rule list and `rubrics.yml` stay two places, as F002

- fork: the review says the rule list is in the skill and in `rubrics.yml`, with no test that they agree
- taken: dispute, as F002. the two lists predate this pull for every rubric, and a sync test is a change for all rubrics, so it belongs to its own pull
- reachable: yes. a later rule edit can reach one list and miss the other
- rational: no. a missed edit shows at the next eval
- relevant: no. the wish asks for two rules in the rubric, and both lists carry them
- baseless: no. F002 names the decision
- reckless: no. a wrong dispute leaves one drift that a later sync test finds
- orphaned: no. none, F002 names it
- rework: clean
- revoke: two-way
- where: `review.rubric=arch-hazards-maintenance.sh`, `rubrics.yml`

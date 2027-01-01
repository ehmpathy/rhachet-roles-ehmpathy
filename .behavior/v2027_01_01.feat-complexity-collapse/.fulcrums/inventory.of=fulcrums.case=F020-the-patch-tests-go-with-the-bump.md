---
rework: clean
revoke: two-way
disputes: enroll-impl-behavior-intent/i004/blocker.1
confidence: 80%
verdict: null
---
# F020 — the patch tests go with the bump, in the bump's own pull

- fork: the review installed the bump and saw 4 tests in `src/infra/patches/*` go red, since they guard the bhrain patch the bump removes
- taken: dispute. the director decided the bump and the removal of the patch stay out of this pull, so on this pull's tree the patch is present and the 4 tests are green. the tests retire with the patch in the pull that lands the bump
- reachable: yes. a reader who installs the bump on this tree sees the 4 red
- rational: no. the bump is not in this pull, so no merge of this pull reaches the red
- relevant: no. the wish asks for two rules, and the patch tests guard a patch this pull leaves whole
- baseless: no. the director note names the bump as out of this pull, and the patch file is on disk
- reckless: no. a wrong dispute leaves the tests for the bump's pull to retire, and CL002 names that pull
- orphaned: no. none, CL002 names the bump and the tests as that pull's work
- rework: clean
- revoke: two-way
- where: `src/infra/patches/`, `.cascades/CL002`

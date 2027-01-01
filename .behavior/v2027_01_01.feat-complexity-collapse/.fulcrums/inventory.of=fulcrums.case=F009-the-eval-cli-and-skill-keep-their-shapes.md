---
rework: clean
revoke: two-way
disputes: repo-rules/i001/nitpick.1
confidence: 85%
verdict: null
---
# F009 — the eval cli's refusals and the rubric skill keep their shapes

- fork: the repo-rules lane raised four nitpicks on `cli.ts` and the rubric skill: the fix line reads as unmarked prose (nitpick.1), the hint names `rubrics` (nitpick.2), the errors go to stderr only (nitpick.3), the edited skill has no jest test (nitpick.4)
- taken: dispute all four, in this one entry
  - nitpick.1: the `fix:` branch is the error's own recovery line, inside its `✋ ConstraintError` block, and the cli prints no `🥥` block anywhere. a hint block would add a second render for one line
  - nitpick.2: `rhx review.eval rubrics` ran in this round and listed the rubrics (`F007`)
  - nitpick.3: the three strings went to stderr before this pull. a copy on stdout doubles every line for a human at a terminal, who sees both streams
  - nitpick.4: the edit adds two rule paths to a list the skill already forwards. a test of the arg vector would check the word split of bash, and the eval run is the test that the paths load: 6/6
- reachable: no, for each
- rational: no, for each
- relevant: no, for each. these are taste on a maintainer's own tool
- baseless: no. the cli and the skill were read, and the eval was run
- reckless: no. a wrong dispute costs a hint line or a test that no caller needs
- orphaned: no. none, each leaves no work behind
- rework: clean
- revoke: two-way
- where: `src/domain.roles/.evals/cli.ts`, `src/domain.roles/architect/skills/review/review.rubric=arch-hazards-maintenance.sh`

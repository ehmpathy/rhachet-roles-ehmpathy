# F12 — the brain-graded skips stay out of this route

## .the fork

5.3 forbids skips. a repo-wide scan finds 13 `describe.skip` / `when.skip` blocks:

- `src/domain.operations/kernelize/clusterKernels`
- `src/domain.roles/librarian/skills/{cluster, brief.compress (5), brief.condense (3)}`
- `src/domain.roles/.evals/eval/{runReviewEval, compareBrains}`

either unskip them in this pr, or itemize them and leave them to their owner.

## .taken, why

leave them, caught as `.dream/v2026_12_01.fix.brain-graded-suites-skipped.md`:

- each predates this route and lies outside its wish (gh stderr in release and push)
- each is a paid, brain-graded suite; a run needs `OPENROUTER_API_KEY`, absent from this host's keyrack (the same handoff as the real-gh key)
- several are also excluded from ci's `testMatch` on purpose; to unskip them would not make ci run them
- the skips in the suites this route changed: zero (`git.release`, `git.commit` scanned, 0 matches)

## .rework

clean: an unskip in a later pr touches none of this route's files.

## .confidence

70%. the stone's rule reads "fix it anyway"; this call weighs that against the wish's scope and a key no clone has.

## .where

`5.3.verification.yield.md`, zero skips section.

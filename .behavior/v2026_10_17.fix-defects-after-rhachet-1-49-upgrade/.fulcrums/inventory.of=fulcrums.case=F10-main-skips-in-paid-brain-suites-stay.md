# F10 — main's skips in paid-brain and live suites stay; this pr declines to lift them

## .the fork

the 5.3 gate says "remove every skip". a repo-wide grep finds 19, and none sits in a file this pr
touches:

- 15 `describe.skip` / `when.skip` in librarian (`brief.compress`, `brief.condense`, `cluster`),
  `kernelize`, and `.evals` suites. each makes real openrouter brain calls (`BRAIN_SLUG`,
  `jest.setTimeout(180_000)`)
- 3 `given.runIf(isLiveTargeted({ mechanism: 'github' }))` in `git.pull.watch.github.real`
- 1 `given.skipIf(!!process.env.CI)` in `git.repo.test.play` case19, noted: real npm/keyrack calls
  can hang on npx install prompts

the two paths:
- **a.** lift them here
- **b.** leave them, and catch the debt as a dream

## .taken: b

- to lift them fails SAFE. each ci push would spend paid brain calls, and the live github suites
  would need a token ci does not carry. case19 could hang a shard
- to lift them fails CLEAN. it ripples into five suites and their keys, none of them in this route's
  domain (permissions on the split layout)
- each skip predates this branch, as `git log` on the suites shows (e.g. `brief.compress`, 2026-10-11)

## .rework: clean

a follow-up pr lifts them one suite at a time. naught here depends on them.

## .confidence: 82%, why not higher

the gate's text admits no exception. a council may rule that a skip seen is a skip owed, whatever
its scope.

## .where

`5.3.verification.yield.md` (zero skips) · dream `v2026_12_25.fix.lift-skips-in-paid-brain-suites`

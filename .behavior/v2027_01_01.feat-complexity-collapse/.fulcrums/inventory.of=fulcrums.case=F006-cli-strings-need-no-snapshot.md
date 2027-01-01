---
rework: clean
revoke: two-way
disputes: ergo-friction-hazards/i001/blocker.1
confidence: 85%
verdict: ruled, stands
---
# F006 — the eval cli's own strings need no snapshot, and four are snapped anyway

- fork: the review asks a snapshot of the eval cli's help, its refusals, and its error header
- taken: the cli is the maintainer's own entrypoint. no caller parses its strings, and the promise of #1935 is the review's verdict on a design, which the eval table proves. the snapshots exist now, in `src/domain.roles/.evals/__snapshots__/cli.integration.test.ts.snap`: four cases, each a string that a maintainer reads (help, a run with no rubric, an unknown rubric, a compare with no brains). a snapshot of a string that no reader parses was not owed, and it costs one re-snap when the string moves
- reachable: no. the one reader is a maintainer at a terminal
- rational: no. a second reader of these strings does not exist
- relevant: no. #1935's two checks are the eval's job, and the eval is not a consumer of the cli's help
- baseless: no. the cli source was read, and no test or tool parses its output
- reckless: no. a wrong dispute costs a string that nobody parses
- orphaned: no. none, the snapshots are extra cover and owe no repair
- rework: clean — one test file
- revoke: two-way
- where: `src/domain.roles/.evals/cli.ts`

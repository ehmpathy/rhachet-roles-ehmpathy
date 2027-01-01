---
rework: clean
revoke: two-way
disputes: ergo-friction-hazards/i001/blocker.1
confidence: 85%
verdict: null
---
# F006 — the eval cli's own strings need no snapshot

- fork: the review asks a snapshot of the eval cli's help, two refusals, and the malfunction header
- taken: dispute. the cli is the maintainer's own entrypoint. no caller parses its strings, and the promise of #1935 is the review's verdict on a design, which the eval table proves
- reachable: no. the one reader is a maintainer at a terminal
- rational: no. the strings changed in this pull and have no second reader to break
- relevant: no. #1935's two checks are the eval's job, and the eval is not a consumer of the cli's help
- baseless: no. the cli source was read, and no test or tool parses its output
- reckless: no. a wrong dispute costs a string that nobody parses
- orphaned: no. none, a snapshot of a string that no reader parses owes no repair, and the cli had no test before this pull
- rework: clean — one test file, if a reader ever appears
- revoke: two-way
- where: `src/domain.roles/.evals/cli.ts`

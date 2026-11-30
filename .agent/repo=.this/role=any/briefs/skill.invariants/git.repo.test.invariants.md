# git.repo.test invariants

## scope + zero tests = constraint error

any `--scope` pattern that matches zero tests is a domain invariant constraint error (exit 2).

### .why

- no one willingly goes through the effort to `--scope` target tests that don't exist
- zero tests matched indicates: typo in pattern, tests were deleted, or wrong file/name scope
- silent pass with zero tests creates false confidence

### .rule

| scenario | behavior |
|----------|----------|
| `--scope path://foo` matches 0 files | exit 2, constraint |
| `--scope name://bar` matches 0 tests | exit 2, constraint |
| no `--scope` + `--changedSince` finds 0 files | exit 0, success (normal) |

### .best practice: stack path + name for fastest feedback

1. start narrow: `--scope path://myfeature --scope name://case3`
2. widen path: `--scope path://myfeature` (all tests in file)
3. widen name: `--scope name://case3` (all files, one test)
4. full suite: (no `--scope`) only to verify no regressions

## a run past its bound is cut short, as the caller's constraint

each `--what` type a call runs is bounded on its own: 420s (7 minutes) by default, which is also the max, or a lower `--timeout <secs>`. past the bound, the whole suite process group dies, the run says "woah, too slow", and the exit is 2. no type may run past 420s.

the bound is per type, never per call. cicd runs the types at once, so integration and acceptance each get up to 420s. `--what all` gives each type its own 420s, in turn.

### .why

- a suite past 7 minutes holds a crew seat and a box core, and an unbounded run teaches no one it is slow
- a wider bound only hides a slow suite; the fix is its speed, so `--timeout` may narrow the bound, never widen it
- the slow suite is the caller's code: a retry reruns just as slow, so the exit is 2 (caller fixes), never 1 (retry may help)
- a cut that frees no process frees no core, so the bound signals the whole group
- a budget belongs to one type's suites; one type's time must not shrink another's

### .rule

| scenario | behavior |
|----------|----------|
| no `--timeout`, run past 420s | cut short, exit 2, `past the 420s bound` |
| `--timeout N` (N ≤ 420), run past N | cut short, exit 2, `past the Ns bound set by --timeout` |
| any cut | sub branches: the 7 minute best practice budget, the owner, the slowest suites for a jest type, then `repair the speed to fit within the budget and try again`; no explanation sits in parentheses (`rule.forbid.parenthetical-explanations`) |
| `--timeout N`, N > 420 | exit 2 at parse; no suite runs; "fix its speed, never its bound" |
| `--what all` (or `lint,format`) | each type gets its own full bound; one type's time never shrinks the next one's |
| a run that ends inside its bound | no bound line on either stream: the bound shows only on a cut |
| a jest type cut at the bound | the cut names the slowest suites: those that never reported (in flight or queued) first, then those jest tagged past 5s, slowest first |
| `--timeout` not whole seconds (`5m`, `0`) | exit 2 at parse, in plan and apply; no suite runs |
| host with no gnu `timeout` | `gtimeout`, else a bash watchdog; the bound still holds |
| suite exits 124 by itself, inside its bound | not cut short; its own exit stands |
| host where the watchdog cannot give the run its own group | `💥 MalfunctionError`, exit 1; never a false "too slow" |
| the fuse fails before the suite starts | `💥 MalfunctionError`, exit 1; "npm never started" |
| the skill is stopped mid-run (INT, TERM, HUP) | the suite's process group stops at once; no suite outlives the skill; the partial log is kept and named. in multi-mode the parent forwards the stop to the child in flight |
| the skill is SIGKILLed (no trap can run) | the suite runs on in its own group until the fuse fires: at most the bound plus its 10s grace. bounded, not stopped; a caller that must free the seat at once sends TERM first |
| host whose `timeout` is not gnu (busybox) | a probe (`--kill-after=1s 1s bash -c :`) rejects it; `gtimeout`, else the watchdog, takes over |
| a suite child that detaches into its own session | it outlives the cut (the suite's own cleanup defect); the suite's stdout and stderr are files, so the caller's pipe still closes with the skill |

### .no bound noise: the bound shows only on a cut

a run that ends inside its bound prints no bound line, no clock figure, no budget note, on stdout or stderr. the caller needs the bound only once it bites, so the skill discloses it only then. this is main's progressive disclosure rule, `rule.require.pitofsuccess` #3 (hide until needed), and `howto.run-tests` (summary only). a line on every run churns every snapshot and fills every context for no gain.

- shown: the cut (`⏱️ too slow`, the bound and its source, the slowest suites), the above-max refusal, `--help`
- never shown: a `bound:` line, or a shell clock figure, on a run that ends inside its bound

### .the caller's own clock

the skill's bound is not the only clock. a clone runs the skill inside its harness's shell call, which has its own limit (claude code's Bash tool: 2 min by default, 10 min max), and this skill may not run in the background. give the shell call a limit above 450s per type it runs (the bound plus 30s of slack; `--help` states it), or the harness kills the run first and the "too slow" lesson never shows. the 420s max sits inside claude code's 600s shell cap, so every single-type call has a path through a clone's shell call. run slow types in their own calls, as cicd does.

when the skill itself is stopped (ctrl-c, a harness kill), its INT/TERM/HUP trap stops the suite's process group at once; the fuse runs the suite in its own group, so without the trap the suite would run on to the bound.

### .enforcement

`git.repo.test.bound.integration.test.ts` clamps each row.

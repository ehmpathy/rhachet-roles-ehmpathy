# howto: run tests with git.repo.test

## .what

use `rhx git.repo.test` to run tests with automatic keyrack unlock, log capture, and summary output.

## .critical

**always run in foreground** — never use `run_in_background: true` for test commands. tests require interactive terminal for spinners and proper exit code handle.

## .commands

| goal | command |
|------|---------|
| run unit tests | `rhx git.repo.test --what unit` |
| run all tests | `rhx git.repo.test --what all` |
| run scoped tests | `rhx git.repo.test --what unit --scope getUserById` |
| update snapshots | `rhx git.repo.test --what unit --resnap` |
| run thorough | `rhx git.repo.test --what unit --thorough` |
| run integration | `rhx git.repo.test --what integration` |
| run acceptance | `rhx git.repo.test --what acceptance` |
| run lint | `rhx git.repo.test --what lint` |
| pass raw jest args | `rhx git.repo.test --what unit -- --verbose` |
| narrow the bound | `rhx git.repo.test --what unit --mode apply --timeout 120` |

## .flags

| flag | description |
|------|-------------|
| `--what` | test type: lint, unit, integration, acceptance, all (required) |
| `--scope` | regex pattern for jest's `--testPathPatterns` (optional) |
| `--resnap` | set `RESNAP=true` to update snapshots (optional) |
| `--thorough` | set `THOROUGH=true` for full test runs (optional) |
| `--timeout` | bound in whole seconds per `--what` type; default and max 420 (optional) |
| `--` | separator for raw args passed to jest (optional) |

## .auto behaviors

- **keyrack unlock**: integration and acceptance tests auto-unlock `ehmpath/test` credentials
- **log capture**: all output captured to `.log/role=mechanic/skill=git.repo.test/what=${TYPE}/`
- **summary only**: terminal shows summary (stats, log paths), not raw jest output

## .bound: 7 minutes per --what type, hard

no `--what` type runs past 420s. the bound is per type, never per call: cicd runs the types at once, so integration and acceptance each get up to 420s. `--timeout <secs>` may narrow the bound, never widen it: a value above 420 is refused at parse, exit 2. a type cut short prints `⏱️ too slow`, says "woah, too slow", and exits 2.

- the slow suite is yours to root cause: the cut names the slowest suites; narrow with `--scope`, fix why it is slow
- no suite earns a wider bound; a suite that needs more than 7 minutes is a speed defect
- ctrl-c (or a kill of the skill) stops the suite at once; the bound is a cap, not a hold
- `--what all` gives each type its own full 420s, in turn
- the bound shows only on a cut: a run inside it prints no bound line (summary only)
- a caller that runs the skill under its own time limit (an agent's shell call, a ci step) must allow more than 450s per type it runs (the bound plus 30s of slack; `--help` states it), or the caller's clock fires first and the "too slow" lesson never shows

## .scope is regex

the `--scope` flag uses jest's `--testPathPatterns` which expects regex, not glob:

```sh
# correct: regex pattern
rhx git.repo.test --what unit --scope getUserById
rhx git.repo.test --what unit --scope "customer.*"

# wrong: glob syntax
rhx git.repo.test --what unit --scope "**/getUserById*"
```

## .the grove — a wait is normal

full and `--thorough` jest suites take a slot from one pool per machine. the cap applies on a shared box, local or a grove: default 4, `GIT_REPO_TEST_SLOTS` to override. ci runs uncapped. when every slot is held, the run waits, names each holder (tree · type · pid · age), and beats every 30s. it never fails for the wait.

- a wait adds to the run's wall time. set the Bash tool's `timeout` parameter (milliseconds) for every full run: `600000`, its cap, for `integration`, `acceptance`, or `all`. its default (2 minutes) cuts a full run short
- when wait plus run may pass the cap, do not reach for the background (a hook blocks it): take the fast lane below, run one type at a time, or ask your human to run the suite
- a tool timeout stops the call; on SIGTERM or SIGHUP the skill stops its own test tree, and the slot frees once the skill exits. a rerun joins the queue anew
- `--timeout` counts from the claim, not from the start of the wait; it reaches each child of a `--what all` run
- `--what all` claims a slot per child type, so a busy grove can make each child wait
- the fast lane: a path `--scope` without `--thorough` bypasses the bound. a `name://` scope alone loads every file, so it is bounded. a wait with no path scope names this lane
- a holder past 30m is named as possibly hung. a clone may not run `pgrep` or `kill`: ask your human, who should check its tree first (`pgrep -lP <pid>`); a long suite may still be at work
- a full pool with low load in sight may hold suites you cannot see (a tree on an older skill version, a container with its own `/run/lock`); the holders list names each pid

## .exit codes

| code | semantics |
|------|-----------|
| 0 | tests passed |
| 1 | malfunction (npm failed, keyrack failed, the bound's fuse could not run) |
| 2 | constraint (tests failed, no tests matched, absent command, too slow, bad `--timeout`) |
| 130 / 143 / 129 | stopped by sigint / sigterm / sighup; the test tree stopped with it |

## .log locations

logs are namespaced by test type to avoid overlap:

```
.log/role=mechanic/skill=git.repo.test/
├─ what=lint/
│  ├─ ISOTIME.stdout.log
│  └─ ISOTIME.stderr.log
├─ what=unit/
│  └─ ...
├─ what=integration/
│  └─ ...
└─ what=acceptance/
   └─ ...
```

## .example output

### success

```
🐢 cowabunga!

🐚 git.repo.test --what unit
   ├─ status: passed
   ├─ stats
   │  ├─ suites: 3 files
   │  ├─ tests: 12 passed, 0 failed, 0 skipped
   │  └─ time: 2.4s
   └─ log
      ├─ stdout: .log/role=mechanic/skill=git.repo.test/what=unit/ISOTIME.stdout.log
      └─ stderr: .log/role=mechanic/skill=git.repo.test/what=unit/ISOTIME.stderr.log
```

### failure

```
🐢 bummer dude...

🐚 git.repo.test --what unit
   ├─ status: failed
   ├─ stats
   │  ├─ suites: 1 files
   │  ├─ tests: 3 passed, 1 failed, 0 skipped
   │  └─ time: 1.2s
   ├─ log
   │  ├─ stdout: .log/role=mechanic/skill=git.repo.test/what=unit/ISOTIME.stdout.log
   │  └─ stderr: .log/role=mechanic/skill=git.repo.test/what=unit/ISOTIME.stderr.log
   └─ tip: Read the log for full test output and failure details
```

## .when to use each type

| type | what it tests | keyrack | typical duration | against the 420s bound |
|------|---------------|---------|------------------|------------------------|
| lint | code style, format | no | < 5s | far under |
| unit | pure logic, no i/o | no | < 30s | far under |
| integration | db, apis, services | yes | 1-5 min | under; past 7 min is a speed defect to fix |
| acceptance | full flows, contracts | yes | 1-10 min | past 7 min is a speed defect; split the run with `--scope` until each call fits |
| all | lint → unit → integration → acceptance | yes | 5-15 min | each type gets its own 420s bound; run slow types on their own |

typical durations are the figures this howto has long carried, not a measurement.

## .diagnosis workflow

1. run targeted test: `rhx git.repo.test --what unit --scope getUserById`
2. if fails, read log path from output
3. full jest output in the log file, not terminal
4. fix code, rerun same command
5. run broader tests: `rhx git.repo.test --what unit`

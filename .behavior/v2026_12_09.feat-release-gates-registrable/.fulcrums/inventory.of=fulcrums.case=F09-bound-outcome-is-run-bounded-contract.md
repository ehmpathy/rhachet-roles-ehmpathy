# F09 — `BOUND_OUTCOME` is a declared output of `run_bounded`, not an undeclared global

## .the fork
- (a) wrap `run_bounded` so it returns its outcome as an explicit value, and stop to read the global
- (b) read `BOUND_OUTCOME` as `run_bounded` documents it

## .taken: (b)
- `git.repo.test.operations.sh` line 46 declares `BOUND_OUTCOME=ended` at source time; line 202 resets it to `ended` at the start of every `run_bounded` call, so a stale value from a prior gate cannot leak; the header (lines 16-18) names the globals as the contract: "run_bounded reports through globals (BOUND_OUTCOME, BOUND_PGID)"
- a bare read after the call is therefore bound (`nounset` cannot fire) and fresh
- a wrapper would restate that contract in a second place; the one consumer in this repo, `git.repo.test`, reads it the same way

## .rework: clean
- a wrapper later is one function

## .confidence: 82%, why low
- the contract is an ambient global by design; a future change to `run_bounded` that skips the reset would hit every consumer, and this file would not be the one to notice

## .where
- `git.release._.run_release_gates.sh`, `_run_one_release_gate` (copies `BOUND_OUTCOME` to `RELEASE_GATE_ONE_OUTCOME`)

## .verdict
- open

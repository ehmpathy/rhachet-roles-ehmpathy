# F7 — sourced operation cases stay, and the git isolation stays suite-wide

## the fork

peer review of 5.3 raised two points on the test design:

- `[case55] [t4]` and `[t7]` source `git.commit.operations.sh` and call `get_first_behavioral_commit_hash` / `get_closest_ancestor_branch` directly (r7 nitpick.2)
- `GIT_CONFIG_GLOBAL=/dev/null` is set process-wide in `jest.integration.env.ts`, so it reaches every integration suite (r4 nitpick.3)

- the `[case55] [t5]` plan render fakes the `gh` identity probe on the path (r3 nitpick.1), per `howto.mock-cli-via-path`; the plan mode opens no pr, so the title render is the one contract under test and a live token adds a network call with no verdict
- `[t4]` and `[t7]` read as system-POV helper checks, not an actor walk (r5 nitpick.1); the actor walk for the same verdicts is `[t1]` and `[t5]`
- **A, keep all**: the sourced calls pin the operation contract that three callers share, and the fix lives in that function; the env isolation is the only way to keep the machine's git config out of every suite that spawns git
- **B, rework both**: drive `[t4]`/`[t7]` only through the cli, and scope the env per suite

## taken: A

## rework: clean

each is a local test edit, with no ripple to prod code.

## confidence: 80%

the cli path covers the same verdicts in `[t1]`/`[t5]`, so the sourced cases add the direct contract of the shared function; a per-suite scope would repeat the leak the isolation closes.

## where

`.reviews/peer/5.3.verification._.review.i001.*.r004.*` (nitpick.3) and `*.r007.*` (nitpick.2).

## verdict

settled by the director, 2026-12-14: A stands. keep the sourced [t4]/[t7] cases, the faked gh identity probe in [t5], and the suite-wide git config isolation.

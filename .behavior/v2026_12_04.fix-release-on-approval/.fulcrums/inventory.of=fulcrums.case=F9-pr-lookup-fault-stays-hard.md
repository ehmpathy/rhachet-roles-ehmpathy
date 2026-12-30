# F9: a fault in the pr lookup stays a hard exit

## .the fork

the approval read starts with `get_pr_for_branch`. when that gh query faults, the run can:

- **abort, as the preflight does** — the same lookup runs again at `PR_NUMBER_PREFLIGHT`, so a fault there already aborts the run with the gh text on stderr
- **degrade to "no approval read"** — the stamp rules then decide, and the run reaches the preflight, which aborts on the same fault

## .taken, why

stay hard on apply. a soft fallback only defers the abort to the next line and meets the crew with a wrong stamp refusal first, since the cure is a retry and never a stamp. so a fault in the lookup of the pr, like a fault in the read of its reviews, halts an apply as a malfunction, exit 1, before any spend or arm (vision s7). a plan stays soft, since a plan never ships and keeps its stdout.

## .rework, why

clean: one guard on one assignment.

## .confidence, why

80%. the peer reviewers asked for a soft read; the cost of the guard is a wrong refusal before the same abort.

## .where

`git.release.sh`, the approval read block.

## .verdict

verdict: ruled, stands as built, by the shepherd of #16, 2026-12-30.

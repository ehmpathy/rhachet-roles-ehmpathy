# F6 — a branch parked on one of our commits still wins as parent

## the fork

l3 review found that a branch at exactly one of this branch's commits (a peer cut from our `feat` before its first commit, a `git branch backup`) passes `--is-ancestor`, wins as closest, and hides our `feat`, as in #1679, until it gains a commit of its own. the gap predates the fix. topology cannot tell it from a true stack parent.

- **A, ship #1809 for the reported shape; correct the overclaims; follow up**: narrow the vision line, the code header, and the invariant brief to "a peer with commits of its own"; record the boundary; dream the recorded-parent fix
- **B, close it in this pr**: record the parent at cut time (or read the reflog's creation point) and verify against it. needs a red-first clamp plus edge cases (rebased child, absent record); widens the hotfix

## taken: A

## rework: clean

the guard stays; the followup adds a record and a check around it.

## confidence: 80%

the variant is transient (it ends at the parked branch's first commit) but real.

## where

`.reviews/peer/5.1.execution.from_vision._.review.i003.*.r010.*` (blocker.1) and `*.r011.*` (item 1).

## verdict

settled by the director, 2026-12-14: A. ship now, follow up. dream: `.dream/v2026_12_14.fix.record-the-parent-branch-at-cut-time.md`.

# evidence: the clamp bites

change: `git.commit.operations.sh`, `get_closest_ancestor_branch`. one guard admits a candidate only when `git merge-base --is-ancestor "$branch" HEAD`.

clamps, in `git.commit.set.integration.test.ts`, each a hermetic temp repo:

- `[case55]` (#1679): `main → F feat(gym) → C cont(gym)` on `turtle/gym-kinds`; a peer `turtle/gym-peer` cut from F, with its own commit
- `[case56]` (F2): parent `turtle/board-rentals` with `feat(boards): rental slots`; child `turtle/lesson-seats` cut from it; the parent then advances

| run | case55 + case56 |
|---|---|
| fix in | 8 / 8 pass |
| fix reverted | case55 [t0] [t1] [t2] [t4] [t5] and case56 [t0] fail; case55 [t3] and case56 [t1] pass |
| fix restored | 8 / 8 pass |

logs land under `.log/role=mechanic/skill=git.repo.test/what=integration/`, one per run.

what red proved, before the fix:

| case | red |
|---|---|
| case55 [t0] | a second behavioral `fix:` was accepted (exit 0, expected 2) |
| case55 [t1] [t2] | `cont:` was refused (exit 2, expected 0), with the peer present and after it moved |
| case55 [t3] | `cont:` passed once the peer was deleted: the flip, observed |
| case55 [t4] | `get_first_behavioral_commit_hash` returned empty, so the pr title fell back to the HEAD subject |
| case55 [t5] | the `--push` plan never showed a title: the `cont` was refused first |
| case56 [t0] | the advanced parent won as "closer", so the child's `fix:` was accepted (exit 0, expected 2) |
| case56 [t1] | passes either way: a child past its own `feat` is unaffected |

whole `skills/git.commit/` suite: 16 failures with the fix in and the same 16 with it out, so they do not depend on this change. they sit in git-config identity cases (sponsor case9, operations case36, uses caseSponsorNudge) and real push/gh paths (push case14b, 14e, 18, 23, 28, 33, 41; set case32). the stack paths, `git.commit.set` case12 and `git.commit.push` case9, pass with the fix in.

static: types, format, lint pass.

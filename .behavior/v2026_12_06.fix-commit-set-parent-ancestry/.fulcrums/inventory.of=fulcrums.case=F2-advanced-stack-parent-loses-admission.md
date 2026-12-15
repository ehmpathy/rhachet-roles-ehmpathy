# F2 — a stack parent that advances after the child is cut loses admission

## the fork

B is cut from A at X, then A gains a commit. A's tip is no longer an ancestor of B.

- **A, the wish's rule**: admit only `--is-ancestor` branches. A is rejected, the parent falls back to main, and A's commits count as B's
- **B, keep the nearest-merge-base scan** for branches whose shared commits A "owns". rejected: topology cannot tell this case from #1679. both are "two branches share commits past main, then diverge"; only who authored the shared commits differs. the old scan's choice of A here is the same choice that hid 4b2796b
- **C, read who B was cut from** (`git reflog show refs/heads/B`, "branch: Created from A"). rejected for this round: the reflog is absent on a fresh clone or ci checkout, so the verdict would vary by machine. that is the instability the wish fixes

## taken: A

the wish names the rule, and a pushback needs a stat. there is no count of advanced-stack-parent branches to weigh against the reported flip.

## what changes for the driver (the cost of A)

| B's progress | before | after |
|---|---|---|
| past its first feat | `cont:` ok, second feat refused | same, unchanged |
| zero commits of its own | B's first `feat:` refused, since A's tip = HEAD, dist 0, A skipped, parent main | same, unchanged. a defect that predates this fix, caught as a dream |
| only non-behavioral commits (e.g. a chore) | B's first `feat:` ok; `cont:` refused | `feat:` refused, names A's feat, with the cutover hint (`case56` [t0]); `cont:` lands silent against A's feat (`case56` [t2]) |
| any, pr title | B's first feat | A's first feat |

the fix trades #1679's flip, which any peer could trigger, for a misattribution confined to a stack whose parent advanced: loud on `fix:` / `feat:`, silent on `cont:`, and it moves when the parent moves. the remedy: rebase B onto A (A is then an ancestor again), or cut over. the recorded-parent followup (F6 dream) removes it.

## rework: clean

one helper. C can be layered on later as a tiebreak where the reflog is present, with no change to callers.

## confidence: 85%, why low

no data on how often a stack parent advances before its child's first commit. the commander may weigh that higher than the flip. surfaced in the pr body for that call.

## where

`get_closest_ancestor_branch`, `git.commit.operations.sh:2372-2392`.

## verdict

settled by the director (rhachet-ktlo), 2026-12-13: A stands. a parent that advances after its child is cut no longer counts as its parent, since the fix keys on ancestry of HEAD.

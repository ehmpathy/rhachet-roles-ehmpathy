# F36 — the F35 amendments stand for the commander to rule on at pr review

- **fork**: revert each F35 render change, so the asserts and snaps of `dcb37563` pass again, on the test-intent lane's call · or keep them, and hand the call to the commander at pr review
- **taken**: the second
- **why**:
  - each contract F35 names is this branch's own. against `origin/main` no assert was loosened; the lane itself says so. the verb is unreleased, so no consumer leans on the old text
  - each change answers a peer lane (r4, r6, r10, r11 across i002 to i004). a revert reopens those concerns, so two lanes would demand opposites, which only a human settles
  - each assert is glue, never an invariant: no `[iN]` governs its text, and each invariant assert beside it is unchanged (`rule.forbid.test-edit-without-named-proof`)
  - the route bound already gates it: no release until the commander approves pr #1562. the pr body lists F35 item by item, so the call lands where the commander reads
- **rework**: clean. a revert of any one item is one label in `git.package.install.sh` (or one line in `commands.alternatives.jsonc`, or one mask) and a resnap
- **confidence**: 80%. the lane is right that the author signed off on the author's own edit; the fork is only who decides and when
- **where**: lane r12 of `.reviews/peer/5.3.verification._.review.i005.038cb2877e817e487d.*`
- **verdict**: —

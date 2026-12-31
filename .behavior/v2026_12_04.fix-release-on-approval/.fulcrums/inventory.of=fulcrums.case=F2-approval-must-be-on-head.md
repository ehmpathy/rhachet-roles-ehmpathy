# F2: an approval counts only on the head that ships

- fork: count any latest APPROVED review · or count it only on the pr head sha
- taken: head only, via the peer's `as_fresh`. the wish asks this tree to share the peer's read, and the peer already pins the merge to the approved head
- rework: clean
- confidence: 95%
- where: `_jq_review_gate_rules` `as_fresh` (#1345, l846)
- verdict: overruled by the commander, relayed on #1838: an approval stands across later pushes, until github marks it dismissed or the same approver asks for changes since. `as_fresh` and its "on an older commit" cause are gone (62638888); the merge pin to the head whose checks were read binds what ships, and `git.pull.approval.del` drops an approval the pull outgrew (6318ab70)

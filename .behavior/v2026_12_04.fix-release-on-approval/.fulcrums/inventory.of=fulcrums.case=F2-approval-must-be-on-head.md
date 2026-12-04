# F2: an approval counts only on the head that ships

- fork: count any latest APPROVED review · or count it only on the pr head sha
- taken: head only, via the peer's `as_fresh`. the wish asks this tree to share the peer's read, and the peer already pins the merge to the approved head
- rework: clean
- confidence: 95%
- where: `_jq_review_gate_rules` `as_fresh` (#1345, l846)
- verdict: settled by the wish's contract clause

# F8: port #1345's review read verbatim; no review gate on main

## .the fork

F5's reversal puts this build on main, where #1345's review read and its refusal gate do not exist.

- **port the read verbatim** — `get_pr_reviews`, `get_pr_head_sha`, `_jq_review_gate_rules`,
  `is_pr_approved_by_human`, and the roster `get_all_seaturtle_identity_logins`, byte for byte, same names,
  same files. the approval grants the local level; with no approval, the stamp rules apply as today
- **port the gate too** — `guard_pr_has_human_approval` refuses every unapproved pr
- **write a new, smaller read**

## .taken, why

port the read, not the gate. the wish's own words say that with no approval the extant meter rules apply;
the refusal of every unapproved pr is #1345's scope, not this one. identical functions make the rebase
after #1345 lands a no-op on those hunks, so the two still meet as one read. a new read would be the
second decision point the wish forbids.

consequence for the vision: on main, an unapproved stampless pr meets today's stamp refusal (vision s2–s4
render once #1345 lands, not before). the approval path (s1), the upper blocks (s5), plan (s8), and
`uses get` (s9) land here.

## .rework, why

clean: if #1345 renames a function, this tree follows at the rebase.

## .confidence, why

85%. the director set the base; the port is the only way to share one read from main.

## .where

`git.release.operations.sh`, `git.commit/keyrack.operations.sh`, `git.release._.guard_release_meter.sh`.

## .verdict

verdict: ruled, stands as built, by the shepherd of #16, 2026-12-30.

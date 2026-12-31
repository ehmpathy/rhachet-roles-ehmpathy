# fulcrums: fix-release-on-approval

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1-bot-via-rest-user-type | bots excluded via the peer's `is_human` rule | clean | settled by the wish: conform to the peer | 95% |
| F2-approval-must-be-on-head | an approval counts only on the head that ships | clean | overruled by the commander: an approval stands across pushes until dismissed or the approver asks for changes (62638888) | 95% |
| F3-from-main-reads-no-approval | `--from main --into prod` reads no approval | clean | ruled: best guess stands (director, 2026-12-04) | 85% |
| F4-approval-spends-no-stamp | an approval grants like `allow`: no stamp spent | clean | ruled: best guess stands (director, 2026-12-04) | 90% |
| F5-build-on-peer-pr-1345 | this tree rebases onto #1345 and lands after it | clean | reversed: build on main, in this tree; rebase if #1345 lands first (director, 2026-12-04) | 95% |
| F6-meter-defers-local-to-review-gate | the meter makes no read; it takes the approval verdict as a flag | clean | ruled: best guess stands (director, 2026-12-04) | 85% |
| F7-drop-dependency-drift-on-cutover | the 15 uncommitted dependency edits are dropped on the cutover | dirty | moot: no cutover; the edits stay unstaged and out of the commit (director, 2026-12-04) | 100% |
| F8-port-1345-review-read-verbatim | port #1345's review read verbatim; its refusal gate stays #1345's | clean | ruled: stands as built (shepherd of #16, 2026-12-30) | 85% |
| F9-pr-lookup-fault-stays-hard | a fault in the pr lookup halts an apply as a malfunction, exit 1; a plan stays soft | clean | ruled: stands as built (shepherd of #16, 2026-12-30) | 80% |
| F10-approval-beats-a-local-revoke | an approval grants the local level even where a sponsor ran `block`, since `block` is `del` and the meter cannot tell a revoke from never granted | dirty | ruled: stands as built (shepherd of #16, 2026-12-30) | 65% |
| F11-grant-travels-as-globals | the grant reaches the gate, the arm, and the footers as args and globals, and `RELEASE_USES_LEFT=approval` is a sentinel; one grant record is the cleaner shape | dirty | ruled: stands as built; the cleaner shape stays the caught dream (shepherd of #16, 2026-12-30) | 70% |
| F12-upper-block-shows-alone | a global or org block refuses alone; the local level is not named beside it, so a fresh tree meets it on the next trip | clean | open: best guess from the shepherd's text, for the shepherd to confirm | 80% |

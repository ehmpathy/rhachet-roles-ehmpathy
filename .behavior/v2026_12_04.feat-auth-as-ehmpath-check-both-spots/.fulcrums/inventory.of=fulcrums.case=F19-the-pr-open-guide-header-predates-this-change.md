# F19 — the pr-open guide header predates this change

- **fork**: the push guide opens `🥥 your commit is pushed; to open its pr, one of:`. a reviewer grades it against the coconut-hint rule: the header is not the canonical `🥥 did you know?`, and "your commit is pushed" is a status the render needs. rework the header here, or keep it?
  - (a) move the status line into the render above the constraint, and put the commands under the canonical header
  - (b) keep the header; this change edits one word of it
- **taken**: (b)
  - on main the line reads `🥥 your commit is pushed; to open its pr, either:`; this change swaps `either` for a count-aware word (`one of`), to end the visual blemish that r6 raised in round i001
  - the header, the status in it, and the tree around it are the push family's paved shape; a move of the status into the render changes the contract of every push refusal and re-snaps each of them, a lift that is larger than this change
  - the status is not lost: the render's own `✋ ConstraintError` tree names the pr-open step that failed, and the guide's first words say the commit landed
- **rework**: clean, but it ripples through the push snapshots; caught as the dream `.dream/v2026_12_04.refactor.push-guide-status-into-the-render.md`
- **confidence**: 65%
- **where**: `git.commit.push.sh` (`emit_pr_open_guide`)
- **verdict**: **stands**, ruled by the shepherd of briefs #16

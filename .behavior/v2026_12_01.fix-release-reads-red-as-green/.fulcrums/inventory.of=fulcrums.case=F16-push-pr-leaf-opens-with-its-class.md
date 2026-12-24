# F16 — every failed pr open opens its leaf with its class, json included

## .the fork

- **a.** a failed create reads `pr: ✋ ConstraintError: pr creation failed: …`, the same shape as the find faults (`pr: 💥 MalfunctionError: …`), in the tree and in the json `pr_status`
- **b.** keep main's bare prose `pr creation failed: …`, and render the find faults as bare prose too
- **c.** class header in the tree, bare prose in the json

## .taken

a. one review lane (ergo-snapshot-visual-blemishes, i003) asked for one shape on the `pr:` leaf. `rule.require.qualified-error-headers` asks every human-read error to open with its class, and the find faults already did. the create exits 2, so its class is `ConstraintError`. the json `pr_status` carries the same string the tree shows, as it did on main; no caller parses its prefix (a search of `src` finds only the snapshots and three `toContain('pr creation failed')` checks, which still pass). the machine-read field is `pr: "error"`, unchanged.

## .rework

clean: one string in `git.commit.push.sh` and a resnap of case27 and case36.

## .confidence

75%. the doubt: a glyph inside a json string reads odd to a machine consumer (enroll-verif-snapshot-blemishes, i004), and a consumer outside this repo may match on the old prefix.

## .where

`src/domain.roles/mechanic/skills/git.commit/git.commit.push.sh`, the create-failure `PR_STATUS`.

## .verdict

reversed to b., 5.3 round i005. disputed in i004 against enroll-verif-test-intent blocker.1 and enroll-verif-snapshot-blemishes nitpick.4; in i005 the test-intent lane argued that a re-pin beyond the wish needs the commander's sign-off. the class header is cosmetic and beyond the wish, so it was reverted rather than sent up: case27 and case36 read main's `pr creation failed: …` again, tree and json. the find faults keep their class header, which is new behavior of this wish (an unread find never read before).

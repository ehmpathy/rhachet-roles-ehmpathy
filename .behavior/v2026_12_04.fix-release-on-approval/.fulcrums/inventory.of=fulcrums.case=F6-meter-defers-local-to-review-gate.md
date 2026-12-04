# F6: the meter defers its local level to the review gate

- fork: the meter reads the reviews itself (a second read, a second cause renderer) · or the meter defers the local level on the feature path and takes the review gate's verdict as `--approved-by` at the arm
- taken: defer. one read, one refusal text, and #1345's gate already sits between the meter check and the arm
- cost: the meter's local level on the feature path trusts that the review gate ran. a test owes that order: the review gate runs before every arm on the feature path
- cost: no review + an upper-level block takes two trips (vision s6)
- rework: clean — the meter flag is local; a second read could be added behind it
- confidence: 85%
- where: `git.release.sh` meter check + `spend_release_use_before_arm`
- verdict: ruled, best guess stands (director, 2026-12-04). on main (F5 reversed, F8) no review gate sits before the arm, so `git.release.sh` reads the approval once, via `set_release_approval_from_pr`, and hands the meter `--approved-by <login>` or `--approval-cause <why>`. the meter still makes no read of its own: one read, one cause text

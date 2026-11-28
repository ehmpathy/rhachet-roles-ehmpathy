# F11: the ergonomist's undeclared review skills wait for their own diff

## .the fork
the clamp for architect's undeclared `skills/` dir found the same defect in ergonomist: `skills/review/` ships a `review.by` and 2 rubrics that `getErgonomistRole.ts` never declares, so their advertised `rhx` calls fail. the defect predates the lift.
- (a) fix it in this diff: one line in `getErgonomistRole.ts`, plus a boot placement
- (b) defer: a dream with the shape of the fix; the clamp pins ergonomist as a named known gap that goes red once fixed

## .taken
(b). the fix is outside the lift and not clean: ergonomist's boot and budget move, and its `review.by` joins a slug three roles share, each a change its own reviewers should see. the clamp keeps the gap loud rather than silent: `[case3]` asserts the gap and fails the moment the dir is declared.

## .rework
dirty in the sense the rule asks a fulcrum for: the deferral is a judgment. the later fix itself is one line plus a test move.

## .confidence
80%. a reviewer may call a one-line fix small enough to land here.

## .where
`src/domain.roles/ergonomist/getErgonomistRole.ts` · `src/domain.roles/roles.require-declared-skills-dirs.integration.test.ts` `[case3]` · `.dream/v2026_11_28.fix.ergonomist-review-skills-undeclared.md`

## .verdict
open

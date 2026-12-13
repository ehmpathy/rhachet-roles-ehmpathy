# F3 — execution starts before the vision is approved

## the fork

- **A**: wait at `1.vision` until a human runs `--as approved`
- **B**: build the 5.1 fix and clamp now, and mark no stone until the approval lands

## taken: B

the wish is a p0 with a one-hour bound, and the human said "drive on, fulcrum, and converge" while the approval gate stood. no stone is marked past its gate: the driver cannot grant `--as approved`, and does not try.

## rework: clean

one helper line and one test case. if the vision is rejected or amended, both are rewritten in place. no caller depends on them yet.

## confidence: 90%, why not higher

the human's words read as permission to proceed, not as an approval. the residual doubt is whether the human wants the gate respected strictly.

## where

`git.commit.operations.sh` (`get_closest_ancestor_branch`) and `git.commit.set.integration.test.ts`.

## verdict

open, until the human approves `1.vision`.

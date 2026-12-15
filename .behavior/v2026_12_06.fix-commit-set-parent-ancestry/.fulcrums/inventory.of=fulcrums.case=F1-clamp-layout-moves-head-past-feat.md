# F1 — the clamp layout moves HEAD past the feat commit

## the fork

- **A, literal**: the temp repo is exactly "a branch with one feat commit, plus a peer branch built on that commit", with HEAD at F
- **B, red-first**: the same layout plus one `cont:` commit on the branch after F, so HEAD sits past F

## taken: B

with HEAD at F, `merge-base(HEAD, peer) = HEAD`, so the scan computes dist = 0 and skips the peer even before the fix (`git.commit.operations.sh:2388`, `$dist -gt 0`). the A layout passes under the defect, so it fails the wish's own gate ("red before the fix and green after"). B is the smallest layout that reproduces #1679: on 4b2796b, the defect showed once the branch had moved past the feat.

## rework: clean

it is a test-fixture change in one file. no prod code depends on it. if the commander wants the literal layout too, add it as a second given that is green both before and after.

## confidence: 92%, why not higher

the red-before trait is mechanical and sure. the residual doubt is whether the commander saw the flip at HEAD = F through some path this read misses, such as a peer branch that sits AT F with no commits of its own. traced that path: the peer tip equals HEAD, dist = 0, skipped. no such path found.

## where

the regression clamp in `git.commit.set.integration.test.ts` (5.1 execution).

## verdict

open.

# F16 — the design reworks of level three stay open

## the fork

level three of the peer review raised design alternatives to the shipped cure, on top of the cheap gaps. each is a rework of one leaf, never of the wish:

- inject the fence seams (roots, real HOME) as install input, with no env surface
- key the link refusal on the roots, never on the real HOME
- admit an executable link by identity, never by the executable bit
- wrap `open`, `createWriteStream`, `truncate`, `chmod`, `link`, `mkdtemp`, from a declarative table with a structural test
- replace the HOME swap of `withHomeOfHost` with one env transformer passed to each spawn
- rename the `as*` and `is*` leaves that do i/o to `get*`
- route the run home through `genTempDir`
- a devtime guard on tracked links that leave the repo
- group the leaves in `src/.test/fence/`

## taken, and why

the shipped cure stays, with two cheap repairs from this level: a test per jest config that pins the two calls, and an install check that refuses a root that contains the real HOME. the rest is each a clean rework, since each touches one leaf and no caller outside `src/.test/`, and the commander's bound is nano: one repo, one wish, a pr that waits on the commander's review.

- the env seams exist for the clamp, which spawns a child and sets them through env. an injected input would need the same path through the child's argv, a larger change to a proven clamp
- the link refusal keyed on the real HOME is the vision's decision; the roots form refuses far more, which the vision already weighed (F9)
- the HOME swap of `withHomeOfHost` is bounded to globalSetup, where one task runs (F7)
- the run home as a plain temp dir with an exit cleanup is F11; the leaked dirs the reviewer saw are the runs this work killed mid-way
- the tracked-link guard needs a commander call on an exception, and is a dream

## rework, why

clean: each is one leaf or one test, with no caller outside `src/.test/`.

## confidence, why low

70%. the reviewer ranks the seams and the roots first; the install check closes the roots half, and the seams half is a test-only surface that a stray env var could open.

## where

`src/.test/useFenceOfRealHome.ts`, `getAllRootsOfFence.ts`, `getOneRealHomeOfFence.ts`, `assertLinkOutsideRealHome.ts`, `withHomeOfHost.ts`.

## verdict

open: the commander's review.

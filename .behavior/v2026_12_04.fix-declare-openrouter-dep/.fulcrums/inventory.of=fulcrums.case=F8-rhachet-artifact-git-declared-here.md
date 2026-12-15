# F8 — rhachet-artifact-git is declared in this pr

## .the fork

the clamp's first run on this tree found `rhachet-artifact-git` (devDependencies @ 1.1.5) imported by four shipped files. one of them, `compress.via.bhrain.ts`, is loaded by the published skill `brief.compress.sh` (`MECH_JS="$SKILL_DIR/compress.via.bhrain.js"`), and `brief.condense` reaches it too. a consumer gets the package only as a dependency of `rhachet` (rhachet's `dependencies` @ 1.1.5): npm hoists it, pnpm's strict isolation does not.

- **declare it here** — the same defect class as the wish, one manifest line, at rhachet's own pin so the tree dedupes
- **list the importers as dev-only** — false: a consumer runs them
- **defer it** — leaves the clamp red, or needs a dev-only entry that lies

## .taken, why

declare it here. the clamp (outcome 2) cannot pass honestly otherwise, and the fix is one line in the same section the wish already edits.

## .what it corrects

the vision's inventory entry I1 said no consumer path loads `rhachet-artifact-git` ("no non-test caller"). that was false: the claim came from a search that missed the shell entry. I1/I2 were a live defect for pnpm consumers of the librarian's compress and condense skills, not a latent one.

## .rework

clean — one manifest line.

## .confidence — 85%, why not higher

a reviewer may read it as scope beyond the wish's named package; the wish's bound ("declare the dependency where runtime needs it") covers it.

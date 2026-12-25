# F8 — on rebase, take main's copy wherever #1028 already fixed a part

## .the fork

`origin/main` (v1.46.3) holds #1028, which fixed half of this route's surfaces its own way. per
overlap, the rebase either:

- **A.** takes main's copy and ports only what main lacks
- **B.** keeps this branch's copy and rewrites main's to match

## .taken: A, and why at the time

main's copies are merged, reviewed, and run green in ci; this branch's are not. where both solve
one part, main's is the lower-risk one, and B would re-litigate a shipped decision. two cases tip
it hardest:

- the PermissionRequest entry: main seats it via `init.claude.permissionrequest.sh`, which survives
  `rhachet init`; this branch's hand entry does not (F5). main's is strictly better
- the test util: main's `getOneRepoSettingsPath` is one name already in use; a second util for one
  concept is a synonym. the grove-entry rule ports into main's name

the full sort: `appendix/rebase.onto-origin-main.plan.md`.

## .rework: clean

each overlap is one file or one function. to flip a single row from A to B is one file's swap,
with no caller hardened against the choice.

## .confidence: 85%, and why it is not higher

- the plan was drawn from `git show origin/main:…` reads, before the rebase. a conflict may show a
  dependence those reads missed
- main's `getOneRepoSettingsPath` takes a `claudeDir` with no walk; one caller of this branch's
  walk may need it. if so, the walk ports too

## .where

`appendix/rebase.onto-origin-main.plan.md`; the yield's rebase todo.

## .verdict

awaits the council at the route's end.

# F17 — the p3 `Xm Ys` reads the scene mock's fixed 60s span

## .the fork

- **a.** leave the found release pr's checks on the scene mock's default span (`completedAt` = `startedAt` + 60s), so the last p3 into_prod entry reads `done! Xm Ys in action`
- **b.** pass a sub-minute `completedAtIso` for the release pr view, so every entry in that scene reads `Xs`

## .taken

a. the span is fixed by the mock (`mockGh.ts:180-183`), never by the wall clock, so the entry cannot flip on a slow host: p3 reruns with no resnap stay green, and the full release surface ran green again in round i004. the same default already pins `done! Xm Ys` in p5 on main. b. would bend a fixture so a snapshot looks uniform; it would hide no defect and prove no claim.

## .rework

clean: one argument in `getReleasePrViewJson` and a resnap of one p3 entry.

## .confidence

85%. the doubt: a reader of one scene sees `Xs` and `Xm Ys` side by side and may suspect a clock.

## .where

`src/domain.roles/mechanic/skills/git.release/.test/infra/mockGh.ts`, `getReleasePrViewJson` and `genPrViewJson`.

## .verdict

open; disputed against enroll-verif-snapshot-blemishes nitpick (p3 duration), 5.3 round i004.

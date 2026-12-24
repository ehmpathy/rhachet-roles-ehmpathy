# F18 — the pins this route re-drew ship in the pr, for the commander to rule on

## .the fork

- **a.** keep the re-drawn pins, each with its named proof, and list them in the pr body for the commander
- **b.** revert each to main's pin before the pr opens

the pins:

- p3 into_prod `row-22` (3 entries): a blank `🌊 release: ` title → `chore(release): v1.3.0`, one more `1 left` poll, `Xs` → `Xm Ys`
- p7 why_guard case6: a blank title → `feat(ocean): add surfboards`, the scene now `featPr: 'passed:wout-automerge'`
- push case27 `opened:` → `tried:`: **taken b.** in round i006. the relabel was beyond the wish, so it was reverted; the push snapshot's pre-extant entries are main's again. a clearer auth leaf is caught as the dream `v2026_12_01.fix.release-and-push-refusal-render-polish`

## .taken

a, for p3 and p7: each old pin recorded the defect itself. the blank titles sat over `👌 all checks passed` from a mock pr view that was empty, the false green this wish removes. b. would put that defect back to keep the snapshots byte-equal to main. every original assertion still passes, and the claim now has its own assertion in each: p3 (`🌊 release: chore(release): v1.3.0` then `👌 all checks passed`), p7 case6 (`🌊 release: feat(ocean): add surfboards` then `👌 all checks passed`). the test-intent lane asks a human to sign off a changed pin; the pr is left for the commander's review, so the sign-off lands there.

## .rework

dirty for p3 and p7: their pins follow the mock fix, and a revert would need the false green back.

## .confidence

85%. the doubt: a changed pin is the commander's to accept, and the reviewer lane cannot grant it.

## .where

`.test/infra/mockGh.ts` (`getReleasePrViewJson`), the p3 into_prod and p7 snapshots.

## .verdict

push relabel: reverted, round i006. p3 and p7: open, for the commander; disputed against enroll-verif-test-intent, 5.3 rounds i005 and i006.

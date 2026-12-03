# F9 — concerns on pract-emitted files and extant tests stay out of this route's diff

- **the fork**: peer reviewers graded `since-main`, which includes `.husky/*`, `package.json`, and the lockfile. those changes are a dependency bump (`declapract-typescript-ehmpathy` 0.50.0 → 0.51.3, plus the rhachet role packages) that sat in the worktree before this route began. reviewers raised concerns on them, and on two extant `exec` cases (case3, case7) this route did not write. (a) fix them here · (b) refute here, reseed the pract fixes to their owner
- **taken**: (b)
- **why**:
  - each `.husky` body named in a concern matches `node_modules/declapract-typescript-ehmpathy@0.51.3/dist/practices/husky/best-practice/.husky/*` line for line (read 2026-12-02: `check.secrets.sh:77`, `check.timestamps.sh:183`, `check.yalc.sh:24-50`). a local edit is overwritten by the next `declapract apply`, so the fix belongs in the pract
  - this repo's declapract upgrade is its own concern; the route's wish is the `declapract.upgrade` skill, not the hooks the pract emits
  - case3 and case7 test `exec`, which this route left untouched (the exec-tail count was cut from scope at vision). their exit status is environment-bound (they stop at `fnm use`), so a status assert would trade one flake for another; a fix needs its own look
- **reseed**: dream `v2026_12_02.reseed.declapract-husky-hook-fixes` names each pract concern for `ehmpathy/declapract-typescript-ehmpathy`
- **rework**: clean — a later route can take any of them; no code here leans on the current shape
- **confidence**: 92%
- **where**: `.husky/*`, `declapract.upgrade.integration.test.ts` case3, case7
- **verdict**: —

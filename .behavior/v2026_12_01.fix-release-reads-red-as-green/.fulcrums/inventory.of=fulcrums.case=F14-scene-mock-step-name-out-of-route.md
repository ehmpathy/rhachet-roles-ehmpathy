# F14 — the scene mock's `publish` step name stays out of this pr

## .the fork

- **a.** leave the shared release scene mock as on main; catch the fix as a dream
- **b.** make the mock answer a per-run step name now, and resnap every p3 and p9 suite it feeds

## .taken

a. the literal `publish` comes from the shared scene mock on main (`mockGh.ts`, `run view --json jobs`). it already shows under red checks in six p3 snapshot files this route does not touch. b. ripples into all of them: safe, but not clean.

## .rework

clean: one mock branch and a resnap, as the dream `v2026_12_01.fix.release-scene-mock-step-names` lays out.

## .confidence

80%. the doubt: p9 is new in this pr, and a reader meets the odd sub-line first there.

## .where

`src/domain.roles/mechanic/skills/git.release/.test/infra/mockGh.ts`, `run view` branch.

## .verdict

split, 5.3 round i002. the new p9 snapshots were fixed locally: a p9 wrapper answers `run view --json jobs` per run (`run tests`, `deploy to prep`), so no p9 red check reads `publish`. the shared mock and the six extant p3 snapshot files stay as on main, caught as the dream.

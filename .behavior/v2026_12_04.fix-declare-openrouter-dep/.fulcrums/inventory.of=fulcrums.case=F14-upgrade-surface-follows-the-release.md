# F14 — the `rhx upgrade` surface follows the release

## .the fork

the wish names two surfaces: a fresh install passes `rhachet roles link` and `rhx upgrade`. the acceptance proof runs `roles link` and the require of the main, not `rhx upgrade`. peer review (behavior-intent-coverage nitpick.3) asks for an upgrade case, or an explicit deferral.

options:

- **add an `rhx upgrade` case** — a consumer upgrades from 1.40.0 toward the packed tarball
- **prove the link surface now and defer the upgrade surface to the release**

## .taken, why

defer, and say so. `rhx upgrade` ends in the same module load that `roles link` runs, so the defect it meets on 1.46.0 is the one the permanent red `[case2]` pins (`require` of the main fails on `rhachet-brains-openrouter`). a green `rhx upgrade` needs a published fixed version, and the release of this repo waits on the commander review of the pr (seed S2). a case against a packed tarball would prove `roles link` again under another name.

## .rework

clean — one acceptance case, once a fixed version is published.

## .confidence — 70%, why not higher

`rhx upgrade` may also fetch and link in steps that `roles link` skips (it prints the hint `hooks did not land … rerun rhx upgrade`), so a half-success might survive a green `roles link`. the published fix will show it.

## .where

- `blackbox/package.consumer-install.acceptance.test.ts` — `[case2]`, the permanent red

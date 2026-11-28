# F14 · `pnpm.patch`'s test proves the install with a real pnpm, beside the fake

## .the fork

`pnpm.patch commit` ends with `pnpm install`. `rule.require.external-contract-integration-tests` asks for a real call where a contract crosses a boundary. paths: a fake `pnpm` that records its args alone, or a real install beside it.

## .taken: both

- the fake stays for cases 1–3: their fixture (`surfwax@1.0.0`) exists on no registry, and the fake proves the one fact the skill owns about the call (it runs `install`, once, after the patch is written) plus the install-failure path
- `[case4]` runs a real `pnpm install` of a tiny pinned package (`is-number@7.0.0`), then a real `begin` and `commit`. it asserts the edit lands in `node_modules` and the lockfile records the patch: pnpm accepts the patch format the skill writes. a broken path rewrite in the patch turns it red (3 failed), restored → green
- the case keeps pnpm's package cache inside its temp repo and drops `CI` (under it pnpm defaults to a frozen lockfile; a clone runs the skill on a dev box). the ci test job already installs pnpm. an absent pnpm fails the case loud with a `ConstraintError`

## .rework: clean

the real case is one `given` block; no prod code changed.

## .confidence: 90%

the case reads the npm registry; an outage there turns it red. the fixture package is pinned, tiny, and has no dependencies.

## .where

`src/domain.roles/mechanic/skills/claude.tools/pnpm.patch.integration.test.ts` `[case4]`; the fake's `.mock` / `.why` / `.real` note in `genRepoWithPackage`

## .verdict

best-guess: a real install proves the patch, raised by the 5.3 peer review (`mech-external-contracts` blocker.1).

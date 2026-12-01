# F19 · `sedreplace.batch`'s suite shims the `npx rhachet run` dispatcher; the replace itself is real

## .the fork

`sedreplace.batch` hands each pair to `npx rhachet run --skill sedreplace`. its suite runs in a temp git repo outside this one, where no rhachet install can find the skill. two 5.3 peer lanes (`mech-external-contracts`, `mech-test-scope-purity`) mark the shim as a nitpick.

- (a) run each case inside a real rhachet install
- (b) a pass-through shim for the dispatcher alone, `exec bash sedreplace.sh "$@"`

## .taken: (b)

- the shim swaps the dispatcher only; every replace runs through the real `sedreplace.sh`, so each file edit the suite asserts is the skill's own work
- `sedreplace.sh` is proven on its own, for real, by `sedreplace.integration.test.ts`; the dispatcher is rhachet's contract, proven in rhachet
- a temp repo per case keeps each replace off this repo's files; a real install per case would cost a full `pnpm install` per case
- the shim carries its `.mock` / `.why` / `.real` note, as `rule.forbid.integration.mocks` asks of an unavoidable mock; the sub-call fault case (`[case2][t3]`) needs a dispatcher that fails on cue
- the real dispatcher is proven at acceptance grain: `blackbox/lifted.mods.acceptance.test.ts` `[case2]` runs `sedreplace.batch` plan then apply through `npx rhachet run`, so its sub-call resolves the real `sedreplace`, and asserts the file changes only on apply

## .rework: clean

a real-dispatcher case could land in a repo-local suite; no prod code changes.

## .confidence: 85%

## .where

`src/domain.roles/mechanic/skills/claude.tools/sedreplace.batch.integration.test.ts` (`genFakeBin`)

## .verdict

best-guess; disputed at the 5.3 peer review (`mech-external-contracts` nitpick.1, `mech-test-scope-purity` nitpick.2).

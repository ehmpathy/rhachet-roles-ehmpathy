# F16 — the consumer-install acceptance proof runs on ci, since the keys it needs are the foreman's

## .the fork

peer review (5.3, r3 blocker.1) asks that the one real-registry proof run before this pr passes: run it here, or cite a green ci run. this host's test env lacks `OPENROUTER_API_KEY` and `EHMPATHY_SEATURTLE_GITHUB_TOKEN`; the acceptance runner halts at its keyrack check before the suite starts.

options:

- **stop here and ask the foreman for the keys** — a halt before the pr exists
- **open the pr, and let ci run the proof** — ci has the keys; the pr is the way to a green run, and the route's own ask is to drive ci green

## .taken, why

open the pr and let ci run it. the keys are secret values only the foreman can set; a copy from another env is forbidden, so no lever of mine closes the gap. the proof is written, type-checked, linted, and its parts (the clamp, the transformers, the fault detector, the fault error) each have a test that ran green here. the gate this review asks for ("a proven green ci run") is the very next step of the route: the pr opens, ci runs, and a red there is a defect to fix before stop.

## .rework

clean — if ci shows the proof red, the fix is a commit on the same branch.

## .confidence — 75%, why not higher

the proof has never run end to end. a defect in the pack or install steps shows only on ci, and costs one more round.

## .where

- `blackbox/package.consumer-install.acceptance.test.ts`
- `.behavior/v2026_12_04.fix-declare-openrouter-dep/5.3.verification.yield.md`

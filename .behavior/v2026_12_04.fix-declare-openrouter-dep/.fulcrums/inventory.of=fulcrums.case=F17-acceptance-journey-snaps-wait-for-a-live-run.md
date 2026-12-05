# F17 — the live snapshots of the acceptance journey wait for a live run

## .the fork

peer review (5.3, r4 blocker.1) asks for masked live snapshots of the install, require, and link steps of the acceptance journey, since the failure render is snapped today only from a hand-built fixture.

options:

- **write `toMatchSnapshot()` calls blind** — a new snapshot is written on the first run; ci runs with `--ci`, which refuses to write one, so the first ci run reds on an absent snapshot
- **assert on the contract and keep the render snap at the message transformer** — the assertions name what a consumer sees (exit 0, no "Cannot find module", the fix line); the render of each failure message is snapped at its transformer
- **record the snapshots from a live run, then commit them** — needs the run this host cannot make (F16)

## .taken, why

keep the contract assertions, and record the live snapshots in the pass after the first ci run, once real output exists to mask. a snapshot written from guessed output is a fake pin: it would encode my guess of pnpm's progress text and temp paths. the live output of `pnpm install` is noisy and nondeterministic (progress, timings, cache paths), so the mask needs a real sample to be right.

## .rework

clean — add `toMatchSnapshot()` to the three steps and the negative case, with masks for temp paths, versions, and timings; one commit.

## .confidence — 60%, why not higher

the rule says a snapshot at a stubbed layer is no stand-in for a live one. i do not carry a live sample, so i cannot show the mask is right, and a reviewer may rule that a blind snap beats none.

## .where

- `blackbox/package.consumer-install.acceptance.test.ts`
- `src/.test/asLinkFailureMessage.test.ts.snap` (the failure render today)

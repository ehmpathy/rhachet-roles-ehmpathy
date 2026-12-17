# F5 · timestamp hook: practice copy under its lock, or main's evolved hook

## .the fork
the rebase onto main met two copies of `.husky/check.timestamps.sh`:
- **practice copy** (blob `afea02de`), shipped by declapract-typescript-ehmpathy 0.50.0 together with `.husky/check.timestamps.lock.sh`, which halts every commit unless the hook's blob is exactly `afea02de`. it renders refusals on stderr only, and its header forbids any exemption
- **main's copy** (blob `483aece9`), evolved in this repo with no lock: it skips `.behavior/*/refs/.raw/*`, renders each refusal on stdout and stderr, ends on a coconut hint, and is pinned by `src/.test/check.timestamps.integration.test.ts`

## .taken
the practice copy and its lock stand. main's test adapts to the practice render: stderr carries the refusal, exit codes unchanged, no coconut line; the clean and duration cases are unchanged.

## .why
- the lock is an org guard. to keep main's copy, the lock must go or be loosened, and main's copy carries the one shape the practice header forbids: a path exemption
- the director's rule on this route: an org rule holds unless shown wrong; an upstream pin is a reseed, not a waived red
- main's other two gains (both streams, a coconut hint) are improvements, not exemptions; they belong in the practice so every repo gets them. carried by dream `v2026_11_29.reseed.check-timestamps-both-streams-and-hint`

## .rework
clean: one test file and its snapshot. to reverse, restore main's hook and test and drop the lock (declapract will re-flag the lock on its next check).

## .confidence 80%, why not higher
the change removes behavior a peer pr chose (#1021, #1526) and a test that pinned it; `rule.require.review-test-changes` says to ask before a test degrades prior behavior. no one has settled this fork, so it is flagged for the director.

## .where
`.husky/check.timestamps.sh`, `.husky/check.timestamps.lock.sh`, `src/.test/check.timestamps.integration.test.ts`

## .verdict
settled by the director: the practice copy and its lock stand; the reseed of both-streams output and the hint into the practice stands

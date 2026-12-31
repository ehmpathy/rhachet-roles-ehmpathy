# F11 — the check-permissions overrun under host load goes to its own pr

## .the fork

case58 of `pretooluse.check-permissions.integration.test.ts` measured 11013ms in a local run of 432
tests. the bound is 9500ms, and claude's kill comes at 10s. a killed PreToolUse hook permits.
the case passed alone, and it passed in ci run 51689486831.

the two paths:
- **a.** make the search bound preemptive in this pr
- **b.** catch it as an urgent dream for its own pr, and tell the director

## .taken: b

- the defect is in main's candidate-search loop, which this pr never touches. it is unrelated to
  the split layout
- a preemptive bound ripples into the search, the budget split, and a new load clamp. that fails
  CLEAN for this diff
- the exposure needs a saturated host and a long unpaved compound. it is real, but it is not new
  with this branch

## .rework: clean

a separate pr owns the fix and its clamp. naught here depends on it.

## .confidence: 75%, why low

the harm is a security one: the gate fails open. a council may rule that an urgent defect seen at
the gate is owed now, whatever its scope.

## .where

`5.3.verification.yield.md` (tests executed) · dream
`v2026_12_25.fix.check-permissions-deadline-overrun-under-load`

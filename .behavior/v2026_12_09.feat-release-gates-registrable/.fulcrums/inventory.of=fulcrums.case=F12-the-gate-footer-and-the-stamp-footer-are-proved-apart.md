# F12 — the gates footer and the stamp footer are proved apart

## .the fork
- (a) run a pass apply through the arm in a test, so one snapshot shows the gates footer and the stamp footer together (S2)
- (b) prove each footer where it is made: the gates footer in p9, the stamp footer in the extant p-suites

## .taken: (b)
- the arm spends a use and merges a pr through gh and git; a test that reaches it needs a gh stand-in that answers pr views, checks, and merges, which `rule.forbid.integration.mocks` bars past a recorded call
- the two footers are printed by one function (`print_release_footers`) in a fixed order, gates first; p9 pins the gates block, and the extant release suites pin the stamp footer, so a change to either shows
- the order is one line of that function, read in the same file

## .rework: clean
- a combined snapshot is additive

## .confidence: 75%, why low
- the order of the two footers is unpinned by a test; a reviewer can still grade S2 as never rendered whole

## .where
- `git.release.sh`, `print_release_footers`

## .verdict
- open: for the commander, at review

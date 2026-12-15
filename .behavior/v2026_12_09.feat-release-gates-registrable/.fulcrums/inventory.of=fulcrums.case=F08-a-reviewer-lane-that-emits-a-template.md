# F08 — a lane that emits a blocker with template text is no concern

## .the fork
- (a) answer `arch-smell-scopeleaks` blocker.1 as a real concern and invent a defect to match it
- (b) refute it: the blocker reads `placeholder` in its title, its rule, its body, and its snippet

## .taken: (b)
- the report's blocker.1 is `# blocker.1: placeholder`, `**rule**: placeholder`, body `placeholder`, snippet `placeholder`: the reviewer brain echoed the output template and named no file, line, or rule
- no defect can be repaired that was never named; a concession would be a repair of an empty claim
- the lane stays open for a re-read: a fresh arrival re-runs it against the current code

## .rework: clean
- none: no code was changed for it

## .confidence: 90%, why low
- a malformed lane may stand for a real scope leak the reviewer meant to name and did not; the peer lane `arch-opport-decomposition` graded the same files, and its concerns are repaired

## .where
- `.reviews/peer/5.1.execution.from_vision._.review.i001.1ff7aeca3892b7d359.r005._.given.by_peer.arch-smell-scopeleaks.report.md`

## .verdict
- open

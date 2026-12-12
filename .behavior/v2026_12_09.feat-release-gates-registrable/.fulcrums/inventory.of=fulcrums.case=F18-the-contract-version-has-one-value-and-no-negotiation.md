# F18 — the contract version has one value, so there is no negotiation to test

## .the fork
- (a) add a fixture gate that refuses on an unsupported `RELEASE_GATE_CONTRACT` and snapshot the outcome
- (b) leave it: the runner sends version 1 only, and the version is a signal a future runner can raise

## .taken: (b)
- the seam has no negotiation code: it passes `RELEASE_GATE_CONTRACT=1` and reads no reply. a gate that reads the version and refuses is the gate's own logic, and a refusal from it is one more exit 2, which case3 already proves
- a test of a fixture gate that refuses on a version proves the fixture, not the seam
- case13 proves the version reaches the gate, which is the whole of the seam's side

## .rework: clean
- one fixture gate and one snapshot, if a second version ever ships

## .confidence: 80%, why low
- the brief says a gate "that needs a newer contract than it was given refuses"; a reviewer may want that sentence proved

## .where
- `src/domain.roles/mechanic/briefs/practices/work.flow/release/howto.register-a-release-gate.md`
- `src/domain.roles/mechanic/skills/git.release/git.release.p9.gates.integration.test.ts` (case13)

## .verdict
- open: for the commander, at review

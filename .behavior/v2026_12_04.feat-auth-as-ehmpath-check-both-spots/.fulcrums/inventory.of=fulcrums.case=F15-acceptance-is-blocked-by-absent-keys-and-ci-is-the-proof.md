# F15 — acceptance is blocked by absent keys; CI is the proof

- **fork**: reviewers ask for an acceptance run of the new `--auth` forms against live github. this box has no ehmpath robot login, and a test may not read a real gh token (the walk test header says so). run it anyway, or prove it another way?
  - (a) read the box's own gh token in an acceptance test
  - (b) cover each form by an integration test (a stub `gh` on PATH, the real `gh` on an empty config dir), and let the pr's CI run the suite
- **taken**: (b)
  - each of the four forms has an integration case; the ambient walk has a real-`gh` case on an empty config dir (no credential read)
  - the pr's CI is the proof of the full suite; the pr body says what ran
  - a live-github run needs a robot credential only the foreman possesses; that is a foreman-only key, never a driver lever
- **rework**: clean; an acceptance test can be added later without a change to the code
- **confidence**: 70%, since the reviewers grade a live run higher than a stub
- **where**: `keyrack.operations.walk.real.integration.test.ts`, `git.commit.push.integration.test.ts`
- **verdict**: **stands**, ruled by the shepherd of briefs #16

# F14 — test infra names and the env seams stay as written

- found in the 5.1 peer round: reviewers ask to rename `use*`, `assert*`, and `is*`/`as*` leaves that read the disk; to pass the fence roots and real home as arguments in place of env; to make `useHomeOfTestRun` idempotent; to extract the fence's call list as a named data operation; and to keep the real-keyrack case off the host HOME
- fork: (a) keep as written · (b) rename and re-plumb each
- taken: (a)
  - `use*` is the extant test infra name (`useBeforeAll`, `useThen`, `useWhen` of test-fns), and `assert*` is a guard that throws. neither is a domain operation. `isExecutableFile` and `asRealPathOfWrite` read the disk because the question is about the disk: a pure variant has no answer
  - the roots and the real home are an env seam because the clamp child must inherit them across a process boundary, which an argument cannot do
  - `useHomeOfTestRun` runs once per process, at config load, and a second call in one process moves the pin to a fresh dir, never to the host HOME. a test asserts that
  - the fence's list of calls is already data: two name lists and one loop. a named producer of the same list adds a layer and no clarity
  - the real-keyrack case runs the real `rhx keyrack` by design and is skipped in ci. it reads the host's keyrack, and the host HOME is what that read needs
- rework: clean — each is a rename or a re-plumb of one leaf
- confidence: 75%
- where: `src/.test/`, `src/domain.roles/mechanic/skills/git.repo.test/git.repo.test.play.integration.test.ts`
- verdict: open

# F8 — the one real-keyrack case gets the host HOME; no read-only pointer exists

- found in 5.1: `git.repo.test.play` case19 spawns the real `rhx keyrack unlock`; keyrack reads its host manifest from `process.env.HOME` alone (`discoverIdentities.js:20`, `inferKeyrackKeyStatusWhenNotGranted.js:76`), so under the pin it failed `host manifest not found`. this is the F3 instance the vision named
- fork: (a) a read-only pointer env var, as F3 planned · (b) hand that one spawn the host HOME via `TEST_HOME_OF_HOST`
- taken: (b). keyrack has no pointer var to carry, so (a) does not exist. the case runs the real keyrack on a dev box by design, and it skips in CI. the pin stays for every other spawn
- rework: clean — one `env` line in one case
- confidence: 75%. the spawn can now write the real HOME (keyrack session files), which is what the case did before the pin; it is a deliberate opt-out, named in a comment. cell c25 now has this one instance
- where: `git.repo.test.play.integration.test.ts` case19
- verdict: open

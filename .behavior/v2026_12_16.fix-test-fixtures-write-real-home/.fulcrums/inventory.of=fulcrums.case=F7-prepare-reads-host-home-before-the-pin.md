# F7 — the globalSetup work (keyrack source, wake) runs under the host HOME; the pin lands for the workers

- found in 5.1: `jest.{integration,acceptance}.prepare.ts` run in the main process after the config loads, and call `useKeyrack` (`keyrack.source` reads the host's `~/.rhachet` manifest) and `useWakeOfLivedb` (`rhx use.rds.capacity`). this repo declares `.agent/keyrack.yml`, so a local run reads the host HOME there. a pin at config load would hand them an empty temp dir and break every local integration and acceptance run
- fork: (a) pin HOME in each prepare after its host work, plus in the unit config · (b) pin at config load as the vision says, and bracket the prepare's host work with the host HOME
- taken: (b). the vision's single wire-up site stays (one line per config), and the host work is named: `withHomeOfHost` restores the host HOME for exactly that call, then re-pins. the config call also saves the host HOME in `TEST_HOME_OF_HOST`, since the host HOME can differ from the passwd home (a clone's actor `.home`)
- rework: clean — one wrapper in two prepare files, one env var
- confidence: 80%. the wrap assumes `keyrack.source` and the wake read HOME only in the call itself; a lazy read after the wrap would see the temp HOME. the 5.3 playtest runs the integration suite locally to confirm
- where: `src/.test/useHomeOfTestRun.ts`, `src/.test/withHomeOfHost.ts`, `jest.*.prepare.ts`
- verdict: open

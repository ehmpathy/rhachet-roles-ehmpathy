# F2 — HOME is pinned in each jest config file at load, not per worker

- fork: (a) each worker's setupFilesAfterEnv pins its own temp HOME · (b) each `jest.*.config.ts` pins HOME at load, beside `TZ`, before workers fork
- taken: (b). jest gives each test file a copy of `process.env` (`jest-util@30.2.0/build/index.js:170`), and `child_process` reads the real env when a spawn omits `env`; so (a) would miss exactly the spawns that inherit. the config files already set `TZ` this way
- rework: clean — move one call
- confidence: 90%
- where: `jest.{unit,integration,acceptance}.config.ts`
- verdict: open — flipped from (a) in self-review has-grounded-in-reality

# F11 — the run home is a plain temp dir, not a `genTempDir`

- found in 5.1 self review 3: the repo's tests make temp dirs with `genTempDir` from `test-fns`. `genHomeForTestRun` calls `mkdtempSync` under `os.tmpdir()` and removes the dir on process exit
- fork: (a) `mkdtempSync` and an exit hook, as written · (b) `genTempDir({ slug: 'jest-home' })`, which sits under the repo `.temp`
- taken: (a). all three jest configs wire the autoprune keys, so a `genTempDir` dir made inside a run is reclaimed at teardown. the home is made earlier, at config load, in the main process, before the autoprune `globalSetup` stamps the run. a dir made then would carry the unstamped run slot `_`, and only the 24h age gate would reclaim it: one dir per run piles up. `mkdtempSync` with an exit removal leaves none
- rework: clean — one leaf, `genHomeForTestRun`, swaps its body
- confidence: 70%. the argument is the read of the package docs on the run slot. I did not run `genTempDir` at config load, so I do not know it fails or that it stamps `_` there
- where: `src/.test/genHomeForTestRun.ts`
- verdict: open

# F10 — the corepack cache stays readable under the pin; the host npmrc never does

- found in 5.1: the `set.package` and `git.branch.rebase.lock` suites failed 12 tests under the pinned HOME and none with the pin off. the npm and pnpm shims are corepack, which fetches the pnpm binary from `$HOME/.cache/node/corepack`. a fresh HOME has none, so the shim died on an absent `pnpm.cjs`
- fork: (a) give these suites the host HOME · (b) point corepack at the host cache with `COREPACK_HOME` · (c) also point npm at the host `.npmrc`
- taken: (b) only. `COREPACK_HOME` names the host corepack cache, set when unset and when the path exists. (c) was tried and dropped: the host `.npmrc` can contain a token, and the suites pass on the fixture home alone, so the real-registry case reads the fixture home's own config (none)
- rework: clean — one block in `useHomeOfTestRun`
- confidence: 75%. `COREPACK_HOME` is a writable dir, so a corepack fetch of an absent version would land in the host cache, not the temp HOME. that cache is the tool's own and was warm in every run here
- control: pin off, 106 pass, 1 fail; pin plus `COREPACK_HOME` only, 106 pass, 1 fail. the one fail is `git.branch.rebase.lock` case9, a node-version trace in a masked snapshot, red at baseline and unrelated
- where: `src/.test/useHomeOfTestRun.ts`
- verdict: open

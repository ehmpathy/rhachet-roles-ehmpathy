# F3 — the static clamp reads src value imports, with a declared dev-only file list

## .the fork

where does the "every runtime import is declared" clamp look?

- **built dist, all files** — sees exactly what ships, but needs a fresh build and flags test fixtures that tsc emits (`genHookTempCwd.js` → `test-fns`, perfeval files → `bottleneck`)
- **built dist, graph from entrypoints** — precise for `main`, but skills reach dist files through `.sh` entrypoints the graph would have to parse
- **src value imports** (skip `import type`), all non-test files, minus a declared dev-only list where each entry carries its why — no build, fails closed for every new file

## .taken, why

src value imports with a declared dev-only list. a new file is runtime by default; a file opts out only by name, with a reason a reviewer can dispute.

- "value import" covers three forms, since src uses all three: static `import … from 'x'` (not `import type`), dynamic `await import('x')` (`compress.via.llmlingua.ts:63-64`, `compress.shared.ts:13`), and `require('x')` (`src/.test/spawnInPty.ts:52`)
- dev-only by convention, no list entry needed: `*.test.ts`, `*.integration.test.ts`, `*.acceptance.test.ts`, and any file under a `.test/` or `.test.utils/` dir (the repo's own test-infra dirs: `src/.test/`, `git.pull.watch/.test.utils/`). the hand-kept list then has only the residue — perfeval and eval files, and test fixtures outside those dirs (`genHookTempCwd.ts`, `genPermissionLayersFixture.ts`)
- the clamp reads TypeScript only. a shell skill that shells out to a devDependency binary is out of its reach (F6)

## .rework

clean — the clamp is one test file; its input source can change without a touch to prod code.

## .confidence — 70%, why not higher

the dev-only list is a hand-kept list, which `rule.forbid.workarounds` warns against. the alternative (graph from every skill entrypoint) may prove cheap once the blueprint reads how skills invoke dist.

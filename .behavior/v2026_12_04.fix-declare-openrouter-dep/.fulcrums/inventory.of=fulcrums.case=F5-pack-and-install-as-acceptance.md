# F5 — the pack-and-install proof is an acceptance test with real registry access

## .the fork

- **acceptance test, real install** — `npm pack` the build, install the tarball + `rhachet` into a temp consumer from the public registry, require main, run `roles link`
- **integration test, offline** — look up each runtime import against a node_modules built only from `dependencies`, with no network

## .taken, why

acceptance, real install. it is the only form that walks the road the consumer walks, and `rule.forbid.integration.mocks` + `philosophy.verification-strictness` reject a simulated install. the static clamp of case=4 is the fast offline half.

## .what the proof pins

the temp consumer installs `rhachet` at this repo's own `devDependencies` pin, never `@latest`. so the proof grades this package's manifest against the host it was built with, and a new rhachet release cannot red this repo's suite for a cause outside it. the brain packages come in unpinned by the consumer — exactly as a real consumer gets them, through this package's `dependencies`.

## .rework

clean — one test file in `blackbox/`.

## .confidence — 80%, why not higher

registry access in ci adds a network dependency and ~30-60s per run; a reviewer may ask for an offline local-registry form instead.

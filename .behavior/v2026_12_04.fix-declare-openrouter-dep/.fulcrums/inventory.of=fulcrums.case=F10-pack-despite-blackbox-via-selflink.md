# F10 — the consumer-install proof packs the build, against `rule.require.blackbox-via-selflink`

## .the fork

this repo's own mechanic rule `rule.require.blackbox-via-selflink` grades `npm pack` in a blackbox test as a blocker: a blackbox suite must symlink `node_modules` from the repo root via the `link:.` self devDependency.

- **obey the rule** — symlink `node_modules`. then the consumer sees every devDependency of this repo, and the defect this route fixes is invisible by construction. every extant blackbox suite already does this, and all of them passed on 1.40.0–1.46.0 while consumers failed
- **pack, as a scoped exception** — the suite's subject is the published manifest, not a skill's behavior. only an install from the packed tarball reads the manifest the way a consumer's package manager does

## .taken, why

pack, as a scoped exception. the rule's own premise (`link:.` gives the exact build of local dev) is the blind spot this suite exists to cover: the build is the same, the dependency closure is not. the rule's reasons stay true for every suite that tests behavior, and none of those suites is touched; this one suite tests the manifest.

the exception sits in the suite's header with its why, and a dream asks the rule to carve it out by name, so the next reviewer reads a rule that agrees with the code.

## .rework

clean — if a reviewer rules the other way, the suite is deleted and the offline clamp (`src/.test/package.runtime-imports.integration.test.ts`) still keeps the defect from publish; only the end-to-end `roles link` proof is lost.

## .confidence — 80%, why not higher

the rule is a blocker in this repo's own canon, and the route did not weigh it until execution's self-review. a reviewer may prefer the carve-out land in the rule first, in this pr, rather than as a dream.

## .where

- `blackbox/package.consumer-install.acceptance.test.ts` — the `.note` in its header
- `.dream/v2026_12_04.fix.blackbox-via-selflink-carve-out-for-manifest-proofs.md`

# inventory.of=fulcrums

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1-brains-as-dependencies-not-peers | brain packages go in `dependencies`, not `peerDependencies` | clean | best-guessed | 75% |
| F2-rhachet-stays-host-supplied | `rhachet` gets no `peerDependencies` entry in this route | clean | best-guessed | 70% |
| F3-clamp-reads-src-value-imports | the static clamp reads src value imports, with a declared dev-only file list | clean | best-guessed | 70% |
| F4-uncommitted-upgrade-in-worktree | the worktree's uncommitted dep upgrade is kept apart from the fix | clean | ruled — overturned: the upgrade ships with the fix; brains pinned at openrouter 0.2.0, xai 0.3.3 | 60% |
| F5-pack-and-install-as-acceptance | the pack-and-install proof is an acceptance test with real registry access | clean | best-guessed | 80% |
| F7-clamp-fix-line-is-two-steps | the clamp's fix for a devDependency names a hand edit + `set.package.upgrade`, not a fix to `set.package.install` | clean | best-guessed | 85% |
| F8-rhachet-artifact-git-declared-here | `rhachet-artifact-git` moves into `dependencies` in this pr, found by the clamp | clean | best-guessed | 85% |
| F9-acceptance-red-via-published-1-46-0 | the acceptance proof's red is a permanent case against the published 1.46.0 | clean | best-guessed | 80% |
| F10-pack-despite-blackbox-via-selflink | the consumer-install proof packs the build, a scoped exception to `rule.require.blackbox-via-selflink` | clean | best-guessed | 80% |
| F11-bhrain-patch-clamps-retire-with-the-patch | the clamps of the deleted bhrain 0.42.4 patch retire with it; the two-glob scope clamp stays | clean | best-guessed | 85% |
| F12-husky-hooks-are-declapract-output | the generated `.husky/*` hooks keep their upstream defects here; the fix is carried to the template as a dream | clean | disputed to council | 70% |
| F13-process-result-is-one-named-shape | `ProcessResult` stays one named shape, shared by three procedures | clean | disputed to council | 65% |
| F14-upgrade-surface-follows-the-release | the `rhx upgrade` surface follows the release; the link surface is proven now | clean | disputed to council | 70% |
| F15-fixtures-keep-generic-package-names | the specifier fixtures keep generic names, since each name labels the import form under test | clean | disputed to council | 60% |
| F16-acceptance-proof-runs-on-ci-keys | the consumer-install acceptance proof runs on ci, since its keys are the foreman's; the pr is the path to a green run | clean | disputed to council | 75% |
| F17-acceptance-journey-snaps-wait-for-a-live-run | live masked snapshots of the acceptance journey wait for a live sample; contract assertions and transformer snaps stand now | clean | disputed to council | 60% |
| F18-hook-fault-renders-without-a-stub-git-stay-unsnapped | the lock and secrets hook faults reachable only by a stub git or grep are a stated deferral | clean | disputed to council | 65% |
| F19-cosmetic-render-taste-is-left-to-the-council | three cosmetic render choices of the test operations stay as shipped | clean | disputed to council | 70% |
| F6-shell-surface-runtime-deps-deferred | `cluster.sh`'s `npx tsx` (a devDependency) is caught as a dream, not fixed here | clean | best-guessed | 75% |

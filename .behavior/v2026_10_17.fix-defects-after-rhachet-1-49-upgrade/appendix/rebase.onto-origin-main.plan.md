# rebase onto origin/main: what main holds, what this branch still owes

the branch forks at `cb361d33` (v1.39.5). `origin/main` is at `3e63367c` (v1.46.3), 36 commits on.
the branch has no commits of its own, so the rebase carries the uncommitted tree onto main. the
rebase skill needs a clean tree, so it runs right after the first commit (gate: 20:00 Chicago).

## main already holds — drop from this branch, take main's

| part | landed in | this branch's copy |
|---|---|---|
| self-boot `roles boot` hooks deleted, all three roles | #1028 | drop the role edits; take main's |
| PermissionRequest entry in `settings.of.repo.json` | #1028, then `init.claude.permissionrequest.sh` (repo skill, runs after `rhachet init`) | drop the hand entry; main's init seats it and refuses to write through a link |
| `permissions.get` reads the shared layer rule | #1028 | keep only the per-file counts (`READ_FILES` / `READ_COUNTS` + the two append operations), if main lacks them |
| depcheck ignores `.claude` + `.agent` | #1028 | dropped already: matches main |
| repo-settings tests read `settings.of.repo.json` | #1028 + `src/.test/getOneRepoSettingsPath.ts` | adopt main's util name; port the grove-entry rule into it; retire `getOneRepoSettingsFile` unless its walk is still needed |
| boot clamp for the mechanic | `getMechanicRole.test.ts` | keep `getRoles.no-self-boot-hook.test.ts` (three roles), and source its cases from the role registry (i006 r11 item 1); drop the mechanic-only copy |
| brain dir tracked: `.gitignore`, `settings.json`, `settings.of.grove.json`, `settings.of.repo.json` | #1028 | drop the rename from `actor.via.slug=.default`; take main's files |
| boot.yml budget | #1028 | take main's |

## this branch still owes — port onto main

| part | why main lacks it |
|---|---|
| `settings.local.json → settings.of.repo.json` link, tracked | the wisher's third ask; main tracks no local link. a plain `claude` at the repo root loads no repo allows or hooks without it (case 3, case 7) |
| deny rules in claude's glob form (`--org * allow*`, `del*`) + the init drop of the never-matched `* … :*` form | main still writes the `:*` form, which claude never matches: a `--org <x> allow` self-grant of commit quota runs with no prompt. security |
| `is_split_layout_dir`: the grove entry alone marks the split layout | main keys only on `settings.of.repo.json`, so a split actor dir that lost that file reads as the old layout in silence |
| `isSplitLayoutAtDir` parity clamp | the ts and bash twins of the layout rule, run over one fixture set |
| `probe.claude.settings-link` repo skill + its suite | the case 3 and F4 observations, re-runnable in one command |
| `asUnaccountedCommands` no longer blesses a `roles boot` hook | main still carves it out |
| `howto.register-role-boot-hook` brief rewrite | main's copy still teaches the hook F1 forbids |
| this route's artifacts (`.behavior/v2026_10_17…`, its dreams, its dispatches) | route record |

## left out of every commit

- `<repo>/.radio` link (re-pointed to this host's home by a local radio push)
- `.husky/check.timestamps.sh` mode flip
- the worktree's relative re-point of `settings.of.grove.json` (main's dream
  `v2026_11_24.reseed.actor-settings-symlink-replaced-by-a-copy` owns the grove-link fix)

## after the rebase

1. settle each overlap per the tables above
2. re-run types, lint, format, and every suite this branch touches
3. re-measure on the real repo: `rhx permissions.get`, `rhx probe.claude.settings-link --what plain-session`
4. push; the full-suite verdict is ci's, recorded at 5.3

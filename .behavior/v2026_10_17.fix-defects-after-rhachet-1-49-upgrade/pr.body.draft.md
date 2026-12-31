# fix(permissions): plain sessions load the repo settings; deny rules claude actually matches

## .what

#1028 moved this repo onto rhachet's split settings layout. this pr closes the defects left after
it:

| surface | before | after |
|---------|--------|-------|
| plain `claude` at the repo root | loads the home settings only: no repo allows, no hooks | loads home + repo, via a tracked `settings.local.json → settings.of.repo.json` link |
| `--org <x> allow` / `del` on `git.commit.uses`, `git.branch.uses`, `git.release.uses` | twelve deny rules used `* … :*`, which claude reads as a literal prefix; a clone's org-scoped self-grant of commit, cutover, or release quota met no deny | glob form (`--org * allow*`); claude matches it, and no longer warns about it at boot |
| a split actor dir that lost `settings.of.repo.json` | read as the old layout, in silence | the grove entry alone marks the split layout; the absent-actor alarm fires |
| a `rhachet roles boot` hook re-added to any role | `asUnaccountedCommands` blessed it | refused; a registry-wide clamp fails |

## .changes

- `.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.local.json` → `settings.of.repo.json`,
  tracked (the brain-dir `.gitignore` already re-includes it). guarded by `repo.claude.settings`
- `init.claude.permissions.jsonc`: the twelve deny rules in claude's glob form.
  `init.claude.permissions.sh` drops the twelve retired strings on reinit, by exact match; a
  human's own `* … :*` rule stays, since the auto-approve decider still honors it. a manifest clamp
  refuses any `Bash` rule that mixes a mid-pattern `*` with a `:*` suffix
- repo `settings.of.repo.json`: the twelve denies in glob form, and the role's `git.package.patch set`
  allows in place of the retired `begin`/`commit`
- `permissions.layers.operations.sh`: `is_split_layout_dir` keys on `settings.of.repo.json` or the
  `settings.of.grove.json` entry. its ts twin `isSplitLayoutAtDir` runs over the same fixtures in
  `isSplitLayoutAtDir.integration.test.ts`, and `getOneRepoSettingsPath` applies it
- `asUnaccountedCommands`: no `roles boot` carve-out. `getRoleRegistry.no-self-boot-hook.test.ts`
  clamps every registry role
- repo skill `probe.claude.settings-link`: re-runs the two observations below in one command
- brief `howto.register-role-boot-hook.[lesson].md`: boot.yml + the role's `boot` field; no hook

## .observed with the real binary

- **a plain session loads the repo through the link.** a bare `claude -p` with no `CLAUDE*` env, on a
  fixture repo with this link shape, fires the hooks in `settings.of.repo.json`; with no link it
  fires none. `rhx probe.claude.settings-link --what plain-session`
- **an "always allow" grant never writes through the link.** claude refuses the save on the linked
  `.claude` dir, says so, and keeps the grant for that session alone. the no-link control refuses
  the same way, so the cause is claude's. cost: a re-prompt next session. `--what grant`

## .open, named

- `rhx permissions.get --for` reads only allows, so it calls a denied org self-grant pre-approved;
  the gates refuse it. caught as a dream, with the shape of the fix
- `Write(.route/**)`: claude warns at every boot that it never matches. the bhrain driver role
  contributes it; caught as a reseed dream for that repo
- upstream task to `ehmpathy/rhachet` (own the local link in the layout op; the grove link names one
  host's home): queued on the radio until `EHMPATH_BEAVER_GITHUB_TOKEN` is filled
- task to make the mechanic init own the PermissionRequest entry: queued on the host-local
  `os.fileops` radio

## .tests

- types, lint, format green
- every suite this pr touches green, each new clamp proven red under its defect
- full integration suite: ci

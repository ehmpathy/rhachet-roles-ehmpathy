# howto.register-a-release-gate

## .what

any role registers a gate that `git.release --mode apply` must pass. a gate that refuses stops the release and prints its reason and fix. a tree with no gate releases as before.

## .register

ship an executable at:

```
.agent/repo=<repo>/role=<role>/skills/gates/git.release/<slug>.sh
```

- rhachet links only briefs, skills, and inits, so the gate sits under `skills/`
- scope is every role linked into the tree, enrolled or not, `repo=.this/role=any` too
- the runner calls `bash <gate>`, so the execute bit is never read; set it anyway, so `rhx <slug>` runs the gate alone
- a refusal (exit 2) with no stdout is a malfunction: it must name what blocks and the fix. write the refusal text to stdout; a refusal on stderr alone (the `ConstraintError` habit) reads as a crash, with the stderr quoted
- a file that starts with `_` in the gate dir is a helper a gate sources: the runner skips it
- a gate ignores flags it does not know: the contract may grow a flag, and a gate that exits 2 on an unknown flag would read as a malfunction
- the same data is in the env: `RELEASE_GATE_CONTRACT=1`, `RELEASE_GATE_INTO`, `RELEASE_GATE_FROM`, `RELEASE_GATE_MODE`. a gate that needs a newer contract than it was given refuses
- gates run one after the other, each inside its own 10s bound: N gates cost up to N × 10s, on a bare plan too
- `RELEASE_GATE_BOUND_SECONDS` narrows the bound for a test and never widens it past 10s
- a gate is read only: it checks, and never drains, sends, or edits. `git.release` calls it in plan mode too, so a side effect would fire on a preview

## .the call

```
bash <gate> --into main|prod --from <branch> --mode plan|apply
```

- cwd is the repo root
- a 10s bound per gate; `RELEASE_GATE_BOUND_SECONDS` sets another

## .the answer

| exit | sense |
|---|---|
| 0 | pass |
| 2 | refusal; stdout names the reason and the fix |
| any other, a crash, or the bound fired | malfunction; stdout and stderr are quoted |

- every gate runs, in C-locale path order
- the worst answer wins: malfunction over refusal over pass
- on apply: stamp check, gates, pr preflights, arm. a refusal spends no stamp use
- `--mode plan` previews the gates in a footer and keeps its own exit code
- `--watch` and `--retry` with no apply run no gate

## .why

a role that owns a rule about a release (a lockfile that must be fresh, a cache that must be clean) can enforce it at the one moment that ships. no role edits `git.release`, and `git.release` names no role.

## .see also

- `howto.git-release`
- the skill header of `git.release._.run_release_gates.sh`

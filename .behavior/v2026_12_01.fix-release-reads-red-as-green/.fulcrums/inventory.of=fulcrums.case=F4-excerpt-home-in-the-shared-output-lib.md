# F4 — `as_value_excerpt` lives in `git.commit/output.sh`, the output lib the git skills already share

- **the fork**: one home for the excerpt transformer in `git.commit/output.sh`, read by both the push refusal and the release refusal; or a wet copy in each skill (r5 blocker.1, i002)
- **taken**: one home. `git.commit/output.sh` is the shared output lib of the git skills by extant practice, not a private file of the commit skill
  - seven skills source it today: `git.release/output.sh:21`, `git.package.patch`, `git.branch.cutover`, `git.pull.comment`, `git.branch.uses`, `git.repo.get`, `git.branch.rebase`
  - `git.release` already reads `print_turtle_header` and `emit_both` from it, before this route; `as_value_excerpt` adds no new edge, it rides the extant one
  - `git.release/output.sh` sources it unconditionally, so the release refusal cannot run without it
  - r3 blocker.1 (i001) asked for exactly this: one named transformer, never two inline copies
- **rework**: clean — a copy into `git.release/output.sh` is one function and one call site; a hoist of the whole lib to a `shared/` dir is a separate, repo-wide move (seven skills), out of this wish
- **confidence**: 85%. the residual is the name: a lib that seven skills share still sits under one skill's dir, which is what r5 read as a leak. that rename is real, but it is not this route's
- **where**: `src/domain.roles/mechanic/skills/git.commit/output.sh` (`as_value_excerpt`); `git.release/git.release.operations.sh` (`emit_status_unreadable_refusal`)
- **verdict**: open

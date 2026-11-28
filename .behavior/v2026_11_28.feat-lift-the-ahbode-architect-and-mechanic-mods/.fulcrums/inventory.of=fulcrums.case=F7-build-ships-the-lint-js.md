# F7: the build ships the lint's `.js`

## .the fork
`package.json` `build:complete:dist` rsyncs only `skills/**/*.{sh,jsonc,stone,guard}` into `dist/`. `domain.operations.lint.sh` ends in `exec node "$SCRIPT_DIR/domain.operations.lint.js"`; with the `.js` left out of `dist/`, the lint fails for every consumer while a jest test that runs `src/` stays green.
- (a) add `--include='**/skills/**/*.js'` to the rsync, list the `.js` under `skills.not` so it never boots as a skill, and point the lint's jest test at the `dist/` skill, so the test itself is the clamp
- (a') as (a), plus a new sweep test that asserts each file any skill execs reaches `dist/`
- (b) rewrite the `.js` as a typescript domain operation that `tsc` compiles; breaks verbatim and moves logic out of the skill
- (c) inline the `.js` into the `.sh` as a `node -e` heredoc; breaks verbatim

## .taken
(a). one build line; the file stays verbatim beside its skill (`rule.forbid.logic-in-role-dirs` allows an operation that serves one skill to sit beside it). a skill test that runs the `dist/` build has precedent here (`git.release.p*.integration.test.ts`, `brief.compress.integration.test.ts` point at `../../../../../dist/domain.roles/…`), so the lint's own test goes red before the include and green after, with no new test file. (a') guards the whole class, but today the lint is the only skill that execs a peer file the rsync drops; it waits until a second one appears.

## .rework
clean: one rsync include, one `not:` entry, one path in the test.

## .confidence
85%. a `.js` under `skills/` is new for this repo; a reviewer may prefer (b).

## .where
`package.json` (`build:complete:dist`) · `src/domain.roles/architect/boot.yml` · `domain.operations.lint.integration.test.ts`

## .verdict
open

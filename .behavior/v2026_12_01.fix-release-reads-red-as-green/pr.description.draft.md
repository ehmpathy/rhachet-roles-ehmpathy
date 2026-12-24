# fix(git.release): never read a red pr as green when gh prints a stderr hint

## .what

- every gh call in `git.release` reads its value from stdout alone; gh's stderr goes to a file apart
  - a hint gh prints on exit 0 (`gh event listen`, an update notice) no longer garbles the json, so a red pr reads red under `--watch`, `--retry`, `--apply`, and the bare plan
- an unread status fails loud: `💥 MalfunctionError: could not read the status of pr #N`, exit 1, on both streams, with gh's excerpt and `gh --version`. never zero checks, never green
- `git.commit.push` reads the pr number clean too: a found pr is a bare number, or the push says why it could not read one (exit 1), and never opens a second pr over an unread find

## .proof — each clamp red without its fix, green with it

- `git.release._.get_one_transport_status.stderr-hint` — the verdict matrix, a hint before and after the value, pr and tag
- `git.release.p9.gh_stderr_hint` — the cli walks: red in both hint orders, green, unread status, a mid-watch fault, rate-limit retry, one rerun per run, refused reruns, a commit-status-only red, and `--apply` over red (main's code read it `👌 all checks passed` and armed automerge)
- `git.commit.push` cases 42–48 — a hint beside the pr find and the pr create, tree and json
- `git.release.real` — the real-gh split. its 11 tests stay red here: they need `EHMPATHY_SEATURTLE_GITHUB_TOKEN` under env test, and only the commander fills that key

## .beyond the wish — for the commander to rule on

- closed verdict sets: a check reads green only on SUCCESS, NEUTRAL, SKIPPED; any other conclusion reads red and names itself
- commit statuses read their own status field; a tag reads its own run verdicts
- `get_release_pr` refuses a failed query, never reads it as "no release pr"
- `--retry` reruns each run once, renders a refused rerun (`✋ rerun refused by gh`), says `✋ no rerun tried: not a github actions run` for a commit status, and hints `no rerun landed` when none did (F11: `--retry` alone still exits 0)
- an empty rollup still reads passed (F9); a skipped tag target reads unfound
- refusal shapes: `gh stdout: empty; gh's reason is on stderr` where gh printed no value; "above" dropped from the refusal texts; a whitespace-only value renders visibly
- the jest env git isolation #1388 dropped is restored (F19)

## .pins re-drawn

- p3 `into_prod` (3 entries) and p7 case6: the found release pr now serves real checks, so the title fills in and one poll is added. the old pins showed a blank title over `👌 all checks passed`, the false green this fix removes. each now asserts its claim beside the snapshot (F18)

---

> pushback: the `.husky/*`, `package.json`, `pnpm-*`, and `patches/*` edits in the worktree are not this pr's (F3), and stay out of it.

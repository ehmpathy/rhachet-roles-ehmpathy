# fix(git.release): never read a red pr as green when gh prints a stderr hint

## .what

- every gh call in `git.release` reads its value from stdout alone; gh's stderr goes to a file apart
  - a hint gh prints on exit 0 (`gh event listen`, an update notice) no longer garbles the json, so a red pr reads red under `--watch`, `--retry`, `--apply`, and the bare plan
- an unread status fails loud: `💥 MalfunctionError: could not read the status of pr #N`, exit 1, on both streams, with gh's excerpt. never zero checks, never green
- `git.commit.push` reads the pr number clean too: a found pr is a bare number, or the push says why it could not read one (exit 1), and never opens a second pr over an unread find

## .proof — each clamp red without its fix, green with it

- `git.release._.get_one_transport_status.stderr-hint` — the verdict matrix, a hint before and after the value, pr and tag
- `git.release.p9.gh_stderr_hint` — the cli walks: red in both hint orders, green, unread status, a mid-watch fault, rate-limit retry, one rerun per run, refused reruns, a commit-status-only red, and `--apply` over red (main's code read it `👌 all checks passed` and armed automerge)
- `git.commit.push` cases 42–48 — a hint beside the pr find and the pr create, tree and json
- `git.release.real` — the real-gh split. it needs the ehmpath github token, which ci's secrets lack, so ci skips it, as it skips the repo's other real-api suites; run it by hand after `rhx keyrack unlock --owner ehmpath --env test`
- main's approval suite feeds `get_pr_status` a fake gh; its json now carries the pr status field real gh always returns, so the parse gate reads it

## .beyond the wish — for the commander to rule on

- closed verdict sets: a check reads green only on SUCCESS, NEUTRAL, SKIPPED; any other conclusion reads red and names itself
- commit statuses read their own status field; a tag reads its own run verdicts
- `get_release_pr` refuses a failed query, never reads it as "no release pr"
- `--retry` reruns each run once, renders a refused rerun (`✋ rerun refused by gh`), says `✋ no rerun tried: not a github actions run` for a commit status, and hints `no rerun landed` when none did (F11: `--retry` alone still exits 0)
- refusal shapes: one fact per branch. gh's cause sits on a child branch under its header, in `git.release` and `git.commit.push` alike; json keeps the joined line. a whitespace-only value renders visibly
- an empty rollup still reads passed: a pr just pushed, before gh registers a check, is #1948's, with #1149 (F9)
- the mechanic boot moves `git.pull.comment.get` to `ref`, so the boot fits its budget

## .pins re-drawn

- p3 `into_prod` (3 entries) and p7 case6: the found release pr now serves real checks, so the title fills in and one poll is added. the old pins showed a blank title over `👌 all checks passed`, the false green this fix removes. each now asserts its claim beside the snapshot (F18)
- `git.commit.push` case27: the create failure's cause moves to a child branch

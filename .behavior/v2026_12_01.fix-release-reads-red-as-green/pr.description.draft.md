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
- `git.release.real` — the real-gh split; it runs against the real gh api in ci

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

## .the rhachet upgrade rides in its own commit

- `chore(practs)` carries the upgrade this tree had, per the commander's order: rhachet 1.55.1, bhrain 0.45.0, bhuild 0.26.0, bhrowser 0.3.0, ghlitch 0.4.0, the upgraded `.husky` hooks and `.claude` settings
- 🟡 **4 tests stay red on purpose, until the commander grants the re-patch.** the upgrade drops the bhrain@0.42.4 patch, and bhrain 0.45.0 lacks both its fixes (a one-glob stage bind drops 12 of 13 review files; the promised emit renders the next guide). the `rhachet-roles-bhrain.patch` and `.review-scope` suites pin them. a clone may not patch bhrain without the grant: `rhx git.package.patch.uses allow --package rhachet-roles-bhrain`
- a third commit keeps the behaviors the upgrade touched
  - `prepare:rhachet` seats the PermissionRequest decider again; a fresh `rhachet init` dropped it
  - `pnpm-workspace.yaml` sets `allowUnusedPatches` + `ignorePatchFailures`, so a stale patch never fails an install
  - bhrowser 0.3.0 carries the dropped bhrowser patch's fix upstream
  - bottleneck: pnpm applies both hunks. `git.package.patch get` reads it `underapplied` because the `Group.js` hunk ends with no context lines after it; that misread predates this pr (#1388)

---

> pushback: F3 kept the upgrade out of this pr; the commander's order puts it in, and that order rules.

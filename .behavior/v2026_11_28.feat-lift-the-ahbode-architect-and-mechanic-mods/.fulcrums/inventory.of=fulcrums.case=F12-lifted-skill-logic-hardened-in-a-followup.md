# F12 · defects in the lifted skills' own logic go to a follow-up pr that hardens them, not this lift

## .the fork

the 5.1 peer review graded the seven lifted skills against house rules and found defects in the logic they carry from the source:

- `git.commit.uses.await`: a failed meter read (`|| true`) reads as "shut" and ends as a constraint at the deadline; `--until` is never parsed before `date -d`, so bad input exits 1 with a raw `date` error; `--every 0` polls with no floor
- `sedreplace.batch`: the sub-call's output is captured and dropped, so a failure aborts with no diagnostic; the apply gates on a count scraped from preview text
- `mvsafe.batch`: per-pair refusals open with `⛔`, not a qualified class, and sit above the tree header; apply is not atomic
- `pnpm.patch`: `git diff ... || true` and `pnpm install || exit 1` with no qualified header; commit writes durable files before the step that can fail
- `names.list`, `lines.slice`: `|| true` on pipelines; `wc -l` undercounts a file with no final newline
- decode friction in several (`grep | tr | awk`, positional `process.argv`)
- hints that name unpaved commands or render as plain prose, not coconut blocks

two paths: fix them in this pr, or lift the files as the source has them, apart from the narrow F3 deviations, and fix them in a follow-up pr.

## .taken: the follow-up pr

- the wish asks for each file word for word. F3, which the director settled at the narrow scope, allows only the changes a blocker house rule forces on the lift itself: stdout beside stderr, `--help`, the unknown-arg refusal. Q3 kept the ~20 fix-line edits out of this pr on the same grounds
- none of these defects is new. each runs today in the downstream repo the lift reads from; the lift neither adds nor worsens one
- a fix of each is a behavior change a reviewer must weigh by itself (new exit codes, new validation, new output shape). mixed into a lift diff, it hides among 133 verbatim files, and commit 1 stops as the proof of fidelity
- the bound: a defect whose harm ships with the lift is fixed here, and recorded in the appendix diffs. that covers a write that could forge a human grant (`lines.slice`, `mvsafe.batch`), a lost last line (`lines.slice`), a busy loop or a late deadline (`--every 0`, an unparsed `--until`, a sleep past the deadline in the await), an apply that dies midway (`mvsafe.batch` nested or repeated sources), and a raw git `fatal:` outside a repo. taste, decode friction, and verbatim `.js` logic stay out
- the rest is caught in one dream, `fix.harden-the-lifted-mechanic-skills`, with each defect and the shape of its fix

## .rework: clean

each fix lands in its own skill file, and no caller is hardened against the old shape. a reversal (fix them here) is a set of local edits plus snapshot updates.

## .confidence: 75%

the line between "forced by a blocker rule" and "a defect a blocker rule names" is a judgment. several reviewer concerns cite blocker rules (failhide, qualified headers) against source lines. i believe the F3 scope settled which rules the lift must meet, but a commander could reasonably widen it.

## .where

the seven skills under `src/domain.roles/mechanic/skills/` and `src/domain.roles/architect/skills/domain.operations/`; dream `.dream/v2026_11_28.fix.harden-the-lifted-mechanic-skills.md`

## .verdict

awaits the commander.

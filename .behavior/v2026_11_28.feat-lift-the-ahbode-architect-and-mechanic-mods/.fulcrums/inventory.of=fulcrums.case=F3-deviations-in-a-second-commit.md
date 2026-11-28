# F3: deviations ride a second commit, scoped to blocker house rules

## .the fork
the lifted skills break blocker rules of this repo and its booted roles:
- `rule.require.skill-output-streams`: all 7 skills (the lint + the 6 mechanic skills) write each refusal to stderr alone (`>&2`)
- `rule.require.help-on-demand` (ergonomist): `mvsafe.batch.sh` and `git.commit.uses.await.sh` have no `--help`, and skip an unknown arg in silence (`*) shift`)
- `rule.require.errors-name-the-fix` (ergonomist): about 20 refusals across the 7 skills name the fault but no fix (e.g. `✋ ConstraintError: node is required`)

lossless and house law pull apart.
- (a) all verbatim; reviewers raise each break
- (b) conform every file to every house rule, nitpicks included; lossless becomes unprovable
- (c) commit 1 lands every file verbatim; commit 2 conforms where a blocker rule demands it, each change named with its rule in the pr body

## .taken
(c), at its narrow scope: streams on all 7 skills (one `| tee /dev/stderr` per refusal, text unchanged), `--help` plus an unknown-arg refusal on the 2 skills that lack them. commit 1 proves lossless by its diff alone; commit 2 stays short and named. the ~20 fix lines that `errors-name-the-fix` asks for are left for the commander (Q3): they change the text of every refusal, which grows the drift from the downstream copy until its drop.

both commits land once the route is finished (or when a stone asks for a commit), never mid-route (`rule.forbid.commits-the-route-did-not-ask-for`). until then the worktree is the checkpoint: the copy skill's verify mode proves the verbatim set at any moment, and at the finish the verbatim files go into the first commit (`rhx git.stage.add` on those paths, then `git.commit.set --unstaged ignore`), the rest into the second.

## .rework
clean: commit 2 grows or shrinks; commit 1 stays.

## .confidence
70%. the commander may want zero deviation (a), or the fix lines too.

## .where
the 6 mechanic skills and the lint skill

## .verdict
settled by the director: the narrow scope stands (stdout beside stderr on all 7 skills, `--help` on 2); the ~20 fix lines stay out of this pr

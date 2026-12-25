# F12: claude's own engine runs in no ci test; the fake-claude suite and the hand run stand in

## the fork

the three behaviors this pr leans on live inside claude's compiled binary:
- a plain session loads `settings.of.repo.json` through the `settings.local.json` link
- an always-allow grant is refused on the linked `.claude` dir
- a deny rule in the glob form `--org * allow*` matches, where `--org * allow:*` did not

- **A (taken)** — no ci test drives the real binary. the probe's integration suite pins its own
  logic against a fake `claude`, and each fake documents its `.mock/.why/.real`. the real binary
  was observed by hand, recorded in `appendix/probe.claude.settings-link.evidence.md` and two
  transcripts. `rhx probe.claude.settings-link` re-runs it in one command
- **B** — add a live suite that spawns the real `claude` with a key from keyrack, masks the
  sampled verdict, and snaps the shape
- **C** — add an acceptance suite for the probe, as for a shipped cli

## taken, and why

- **no credential exists to run B.** the repo keyrack has `OPENROUTER_API_KEY` alone; claude code
  needs an anthropic login or key, and neither keyrack nor ci has one. a live suite would go red
  on every push, or would need a skip, which `rule.require.failfast` forbids
- **B would test claude, not this repo.** the probe's job is to observe a claude release. a live
  test would turn each claude release into a red build in this repo, for a fact this repo cannot
  change. the probe reports a malfunction on a changed claude, by design (F6)
- **C has no journey to cover.** the probe lives in `.agent/repo=.this/role=any/skills/`. it is a
  maintainer tool for this repo: it ships in no package, `dist/` has no copy, and no consumer
  calls it. the acceptance rule covers the contracts a user reaches; this is none of them
- the fail-safe for each behavior is pinned where this repo owns it: the gate's absent-actor
  alarm, the seam's deny-honor (`decide-permissions` case13), and the manifest's rule form
  (`init.claude.permissions` case9, case5b)

## rework

clean — B or C each add one test file and touch no prod code. B also needs a human to add a claude
credential to keyrack and to ci.

## confidence, and why it is low

78%. the behavior-verification rule asks for a real call per external contract. the counter is
strong: claude cli is an external contract, and the only real evidence is a hand run that does not
regress on its own.

## where

- `src/.test/probe.claude.settings-link.integration.test.ts`
- `.agent/repo=.this/role=any/skills/probe.claude.settings-link.sh`
- `appendix/probe.claude.settings-link.evidence.md`

## verdict

awaits council.

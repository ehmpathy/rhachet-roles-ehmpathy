# F6: the settings-link probe stays a repo skill, with its fake-claude test

## the fork

- **A (taken)** — keep `probe.claude.settings-link.sh`, its pty driver, and its integration test
  as a `repo=.this/role=any` skill
- **B** — delete the skill once the evidence is in `appendix/`, keep only the evidence

## taken, and why at the time

the probe answers two questions a claude or rhachet release can reopen: does a plain session load
the repo through the link, and what does a grant do to it. the upstream dispatch asks rhachet to
lay the link itself; its `.observed` table cites this probe by name, so the upstream fix can be
re-checked in one command. the repo's boot asks that a tactic
worth repeat become a skill under `.agent/repo=.this/role=any/skills/`. B keeps a one-time answer
that rots the day claude ships a new release.

the test pins claude's screen text only inside the fake; a claude release breaks the real probe
run (a malfunction, by design), never the jest suite.

## rework

clean — delete three files and one snapshot; no caller depends on the skill.

## confidence, and why it is low

90%. the cost is upkeep of a ~500-line test for a tool a human runs rarely.

## where

- `.agent/repo=.this/role=any/skills/probe.claude.settings-link.sh` + `.grant.js`
- `src/.test/probe.claude.settings-link.integration.test.ts`

## verdict

awaits council.

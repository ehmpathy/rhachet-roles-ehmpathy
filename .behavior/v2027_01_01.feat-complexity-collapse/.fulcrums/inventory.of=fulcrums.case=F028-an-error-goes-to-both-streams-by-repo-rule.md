---
rework: clean
revoke: two-way
disputes: ergo-contract-snapshots/i004/nitpick.1
confidence: 85%
verdict: null
---
# F028 — an error goes to both streams, so `tee /dev/stderr` stays

- fork: two lanes say `tee /dev/stderr` prints the text twice on a terminal and want `>&2` only. a third lane (repo-rules) says the repo rule wants an error on stdout and on stderr
- taken: dispute. `.agent/repo=.this/role=any/briefs/rule.require.skill-output-streams.[rule].md` names the form: a failure goes to both streams, by `| tee /dev/stderr`, and a stderr-only error is a blocker. the repo rule is the settled ground; the cli now follows it too (`console.log` plus `console.error`)
- reachable: yes, a terminal shows the text twice
- rational: no as a defect. the doubled text is the cost the repo rule accepts, so that a log and a pipe both see the error
- relevant: no. the lane grades a wrapper line that this pull only reworded; the rule of the repo settles the form
- baseless: no. the rule file is cited above
- reckless: no. a change to `>&2` is one line per branch
- orphaned: no. none, the repo rule names the form and a reader who wants one stream redirects the other
- rework: clean
- revoke: two-way
- where: `.agent/repo=.this/role=any/skills/review.eval.sh`, `src/domain.roles/.evals/cli.ts`

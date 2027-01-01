---
rework: clean
revoke: two-way
disputes: repo-rules/i001/blocker.2
confidence: 85%
verdict: null
---
# F025 — a placeholder concern, and two points about examples and help

- fork: the review of `repo-rules` on 5.3 raises three points that do not break a promise of this pull. blocker.2 is a concern that the reviewer wrote as "not this — omit" with a "placeholder" body and snippet. nitpick.2 says the vision names a refund, a seat reservation, a rate lookup, and an invoice, and not surf domains. nitpick.3 says the usage block of the eval cli should render as a `🥥 did you know?` block
- taken: dispute all three
  - blocker.2 names no file line that breaks a rule, and its own text says to omit it. no change can close it
  - nitpick.2: the eval cases use other domains on purpose, so a pass proves the rule generalizes and is no match of the name `cancelLesson`. they are test inputs, and the rule for examples grades illustrations in a brief. the rules and the demos of this pull keep the surf-school domain
  - nitpick.3: the usage block is help that a maintainer asks for with a flag or a bare call. a coconut hint marks a next move that follows an act. each refusal of the cli already carries its `fix`
- reachable: no for blocker.2 (it has no claim); yes for the others
- rational: no. a maintainer reads the help and the refusals as they are, and the vision sentence says why the eval domains differ
- relevant: no. none breaks a line of the wish, the vision, or the criteria
- baseless: no. the reviewer's own text for blocker.2 is on disk in the given, and the eval cases and the vision sentence are in the diff
- reckless: no. a wrong dispute leaves a help block in plain text, and a next review names it again
- orphaned: no. none, no change is left over by these three
- rework: clean
- revoke: two-way
- where: `.reviews/peer/5.3.verification._.review.i001.*.r001._.given.by_peer.repo-rules.report.md`, `1.vision.yield.md`, `src/domain.roles/.evals/cli.ts`

# rule.forbid.approval-dismissal-without-cause

## .what

never drop an approval only because the review left asks. an approval with asks is an approval: it stands once the spirit of each ask is met.

drop it (`rhx git.pull.approval.del --why "<what changed>"`) for one of two causes, and only these:

- **a call that is hard to take back** — a migration, a published contract, a data write, a release step the review never saw
- **the pull changed well beyond what the review agreed** — new scope, a new dependency, a redesign of what was reviewed

## .why

- an approval grants the release of its pull (git.release), and stands across later pushes. a review that no longer fits the pull must not ship it
- yet an approval is a human's time. to drop one for an ask already met costs that human a second review, for no gain
- the `--why` reaches the approver on github, with a fresh ask to look again; say what changed, never "per review"

## .the test

> **would the approver, shown the diff since their review, say "that is not what i agreed to"?**

- yes → drop it, and name what changed
- no → keep it; meet the asks, reply in each thread

## .examples

| the pull since the review | drop? |
|---|---|
| each ask addressed, as asked | no |
| an ask met another way, same spirit | no; say how in its thread |
| a schema migration added | yes: "a migration landed after the review" |
| a second feature merged in | yes: "the pull now also ships <x>" |
| a typo fix, a test added | no |

## .enforcement

- an approval dropped for asks already met = blocker
- an approval dropped with a `--why` that names no change = blocker
- a hard-to-reverse call shipped on an approval that never saw it = blocker

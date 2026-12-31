# rule.forbid.approval-retention-beyond-intent

## .what

one measure decides whether an approval still covers its pull: **what was already approved.**

two signs say it may not:

- **the changes went beyond what was agreed** — new scope, a new dependency, a redesign of what was reviewed
- **a one-way or dirty fulcrum was opened, beyond what was already approved** — a call that cannot be taken back, or that costs a teardown to undo, and that the approval did not cover

a sign asks you to weigh it, in its context. it does not decide for you. three acts can each be right:

- **keep** it — the sign is real, yet the approval covers it
- **ask** the approver — an approval can leave a question open. *"you never answered this one"* is fair to say back, even on a call that was in the diff they approved
- **drop** it — `rhx git.pull.approval.del --why "<what changed>"`, which asks the approver to look again

forbidden: to ship past a sign with no thought given to it.

## .why

- an approval grants the release of its pull (git.release), and stands across later pushes. a pull can outgrow its review with no line of github to say so
- the cost runs both ways. a pull that ships on a review that no longer fits it ships what no human agreed to. an approval dropped for naught costs a human a second review, for no gain (`rule.forbid.approval-dismissal-without-cause`)
- so the rule helps you weigh. it does not hand you a verdict

## .the test

a question to weigh, never a switch:

> **would the approver, shown what came since, say "that is not what i agreed to", or "you should have asked me that"?**

## .examples

each case names its outcome, and why that outcome fits it.

- **a migration that was in the diff they approved → keep.** they saw it and agreed to it. if they left a question on it open, ask them, and keep the approval while you wait
- **a migration added after the approval → drop, or ask.** a one-way call they never saw. drop it where they would want to read the migration itself. ask where the migration follows straight from a line they asked for, and say so in the thread
- **an ask met another way, in the same spirit → keep.** say how, in its thread
- **a second feature merged in → drop.** that is not what they agreed to: `--why "the pull now also ships <x>"`
- **a rename that reaches a published contract → ask.** it may be the rename they asked for, or a break they would want to weigh. their call, not yours

## .enforcement

- a pull shipped past a sign, with no keep, ask, or drop on record = **blocker**
- a drop with a `--why` that names no change = **blocker**

## .see also

- `rule.forbid.approval-dismissal-without-cause` — the peer: an ask met in spirit is no cause to drop
- `rhx git.pull.approval.del --help` — the drop, and its plan

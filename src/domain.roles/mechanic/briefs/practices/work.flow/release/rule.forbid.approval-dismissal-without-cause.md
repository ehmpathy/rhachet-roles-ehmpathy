# rule.forbid.approval-dismissal-without-cause

## .what

never drop an approval only because the review left asks. an approval with asks is an approval: it stands once the spirit of each ask is met.

whether a pull has outgrown its approval is its own question, weighed by `rule.forbid.approval-retention-beyond-intent`. this rule says what is **no** cause.

## .why

- an approval is a human's time. to drop one for an ask already met costs that human a second review, for no gain
- an ask met another way can still meet its spirit. the reply in its thread says how; the approval needs no second look for it
- when a drop is right, the `--why` reaches the approver on github, with a fresh ask to look again. it says what changed, never "per review"

## .examples

- **each ask addressed, as asked** — keep it, and reply in each thread
- **an ask met another way, in the same spirit** — keep it, and say how in its thread
- **a typo fix, a test added** — keep it

## .enforcement

- an approval dropped for asks already met = **blocker**

## .see also

- `rule.forbid.approval-retention-beyond-intent` — the peer: the signs that an approval may no longer cover the pull, and how to weigh them
- `rhx git.pull.approval.del --help` — the drop, and its plan

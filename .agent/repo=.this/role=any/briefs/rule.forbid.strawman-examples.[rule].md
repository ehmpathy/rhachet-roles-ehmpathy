# rule.forbid.strawman-examples

## .what

a negative example shows a failure someone made, or would make. never one invented so that the rule has a foil.

## .why

- **a strawman teaches naught.** no reader writes it, so no reader is corrected by it
- **it hides the real failure.** the shape people do write sits beside it, unnamed, and looks fine by contrast
- **it weakens the rule.** a reader who sees one contrived example doubts the rest

## .the test

> **where was this seen?**

| the answer | then |
|---|---|
| in code: this repo, a peer repo, production | keep it. say where it was drawn from, with no private names |
| in a review, as a proposal a person or a robot made | keep it |
| it is the next step a reader would take from a known shape | keep it, and name that shape |
| nowhere: it was written to be wrong | cut it. find the failure that was seen, or ship no negative example |

## .how

- draw each negative example from a found case, retold in the house domain
- name its source class in one line: "drawn from a wrapper of a payments vendor"
- a rule with no found failure ships with a positive example alone

## .example

a brief on a converger for an sms carried `if (isNew) send(…)` as its negative. no code anywhere branched on such a flag. the failure in production was another shape: find, send, then record. the strawman sat in four briefs, and the real failure in none.

## .enforcement

- a negative example with no found case behind it = **blocker**
- a negative example drawn from a found case, with no line that says so = **nitpick**

## .see also

- `rule.require.examples-declare-their-polarity` — the name of an example file
- `rule.forbid.shoehorned-briefs` — where an example lives

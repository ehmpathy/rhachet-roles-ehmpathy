# rule.forbid.claims-fitted-to-the-case-that-prompted-them

## .what

never word a claim as narrowly as the one case that raised it. before a claim is written into a brief, list the other cases it must cover, and word it for the whole set. the case that raised it becomes an example.

a peer of `rule.forbid.restated-claims-on-propagation`. that rule keeps a claim out of briefs that do not own it; this one keeps it from a form too small for its own brief.

## .why

- **the case in view supplies the nouns.** a claim settled over an advertiser and a provider gets written as "roles of one actor". the claim was about any two related entities; the words came from the day
- **a narrow claim is read as a narrow rule.** a reader with a surfboard in two services sees "actor", and concludes the rule is not about them
- **the next case forces a rewrite,** in every place the narrow form was written
- one instance hides both misses: too narrow, and too wide (`rule.require.enumerate-before-you-name`, learner)

## .the test

*name two more cases this claim must cover, as unlike the first as you can find. do the claim's own nouns still fit each?* yes → it stands. no → reword it for all three.

unlike means along another axis: a person, then an object; a write, then a read; our service, then a vendor's.

## .the smell

- a rule whose `.what` uses the nouns of its only example
- a claim that names a kind (`actor`, `role`, `service`) where the argument never used that kind
- "and it could also be…" from a reader, on first read
- every example in a brief drawn from one situation (`rule.require.specialize-a-rule-its-readers-look-past`, learner)

## .how

1. write the claim as the case gave it
2. list two more cases, on other axes
3. replace each noun that the new cases do not fit with the widest one the argument supports
4. move the first case to an `.example=` file; add one that is unlike it

## .what is not a break

- a claim that is truly about one kind: say so, and say why the others are out
- a specialization, named as one, with a pointer to its parent
- a claim that waits for a second case before it becomes a rule at all

## .enforcement

- a claim in a `.what` worded with the nouns of its one example, where the argument covers more = **blocker**
- a new rule with no case listed beyond the one that raised it = **nitpick**

## .examples

- `rule.forbid.claims-fitted-to-the-case-that-prompted-them.example=negative.roles-of-one-actor-for-a-claim-about-any-subject`

## .see also

- `rule.forbid.restated-claims-on-propagation` — the peer: too many homes
- `rule.forbid.shoehorned-briefs` — one concept, one home
- `rule.require.enumerate-before-you-name` (learner) — the same move, for a term

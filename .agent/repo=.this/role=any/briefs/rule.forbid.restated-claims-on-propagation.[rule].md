# rule.forbid.restated-claims-on-propagation

## .what

when a newly settled claim makes a sentence in another brief wrong, cut that sentence, or replace it with a pointer to the brief that owns the claim. never write the new claim there.

a specialization of `rule.forbid.shoehorned-briefs`, for the moment a decision is propagated. the parent's examples are all additions: a section, a table, a paragraph. a repair does not feel like an addition, so the parent is looked past.

## .why

- **a repair reads as upkeep.** the author came to remove an error, and leaves a second copy of a claim. no step of it felt like a new section
- **the claim now has many homes.** it is settled once more, and each copy must be found again; one is missed
- **the brief gains a topic its `.what` never named.** a reader who opens a brief on translation finds a sentence on how entities relate
- **the owner's words improve; the copies keep the old ones**

## .the test

*is this brief's subject the claim i am about to write?*

- yes → write it here. this brief owns it
- no → cut the wrong sentence, or cite the owner. write no clause of the claim

## .the smell

- one decision, and the same new phrase in three or more briefs
- a repair longer than the sentence it replaced
- a brief that gains a clause on a topic absent from its `.what`
- "while i am here, it should also say"
- a propagation whose diff touches more briefs than the claim has owners

## .how

1. name the owner: the one brief, or the pair of twin rules, whose subject is the claim
2. write the claim there, once
3. search for each sentence the claim made wrong
4. for each: does the brief still stand with that sentence cut? yes → cut it. no → keep its own point, and cite the owner for the rest
5. afterward, search the claim's central phrase. every hit is the owner, or a pointer

## .what is not a break

- a pointer: the owner's name, and at most the few words that say why a reader would follow it
- a brief whose own claim was wrong, restated in its own terms: that is its subject
- an example file that demonstrates the claim, beside its owner

## .enforcement

- a claim written into a brief whose subject it is not, in the course of a repair = **blocker**
- one settled claim found in three or more briefs, beyond its owner and plain pointers = **blocker**
- a pointer that carries a full clause of the claim it points at = **nitpick**

## .examples

- `rule.forbid.restated-claims-on-propagation.example=negative.entities-joined-by-ref-written-into-three-briefs`
- `rule.forbid.restated-claims-on-propagation.example=positive.three-wrong-sentences-cut-to-pointers`

## .see also

- `rule.forbid.shoehorned-briefs` — the parent: one concept, one home
- `rule.require.a-cue-is-not-a-claim` (learner) — declare-once binds a claim, never a cue
- `rule.require.specialize-a-rule-its-readers-look-past` (learner) — why this is a rule of its own

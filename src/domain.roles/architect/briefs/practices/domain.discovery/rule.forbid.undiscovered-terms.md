# rule.forbid.undiscovered-terms

never enter a term in a domain distillate (a new dobj or dop in the shared vocabulary) that no discovery backs, or whose evidence is not on file
smell: a new dobj or dop with no `domain.terms/<term>.md` · a term that turns out a synonym or an overload of an extant one · a dobj with no account of its attributes, statuses, or refs · a term file that records the choice and no evidence
test: can you point to where the word lived in the domain, and to the file that says so? no → you invented it
cure:
1. run at least one discovery move (howto.domain-discovery); premier: dimensional decomposition + scenario timeline
2. vet against ubiqlang: no synonym, no overload
3. persist it, one file per term, at `.agent/repo=.this/role=any/briefs/domain.terms/<term>.md`: the term and its shape · etymology (why this word, not its rejected synonyms) · the evidence · attributes/statuses/refs (dobj) or inputs/effect (dop) · invariants as checkable rules
bound: discovery is proportionate; an obvious dobj needs a quick vet, not a full matrix. reuse, extension, or rename of a discovered term is exempt
enforcement: a term with no discovery that turns out a synonym or overload = blocker; a proposed term with no `domain.terms` file, or a file with no evidence = blocker; no etymology or rejected alternatives = nitpick; no account of attributes/statuses/refs = nitpick
full: rule.require.domain-discovery-for-term-proposals · rule.require.persist-domain-term-evidence

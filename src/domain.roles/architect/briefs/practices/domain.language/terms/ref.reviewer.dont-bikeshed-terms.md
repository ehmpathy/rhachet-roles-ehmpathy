# ref: dont bikeshed terms

## for reviewers

first: check if the term is already established in the codebase.

if yes: defer to convention, per the extant-name carve-out in `rule.forbid.term.addition.synonym`. do not flag — unless the term is a forbidden family member or on the overloaded list; that word is rename debt, never a precedent.

if no: then check if the new term creates ambiguity.

## step 1: check convention

search the codebase for the term. is it used consistently?

- "brain" — established for llm instances → defer, do not flag
- "skill" — established for executable capabilities → defer, do not flag
- "journey" — established for acceptance tests → defer, do not flag
- "focus" — established for review concern bundles → defer, do not flag

## step 2: only for new terms

if the term is not established, check:

1. **rule.forbid.term.addition.synonym**: does this new term duplicate an established term?
2. **rule.forbid.overloaded-terms**: does this new term carry many senses?

## do flag

synonym additions:
- "client" when "customer" established
- "fetch" when "get" established

overloaded additions:
- "info", "data" (which facts?)
- "handler" (handles what?)
- "process" (verb or noun?)

# tldr

## severity: blocker

forbid synonym additions: do not introduce terms that duplicate established vocabulary.

if the codebase uses "customer", do not introduce "client" for the same concept.

---
---
---

# deets

## .what

review blueprints for new terms that are synonyms of established terms.

## .why

synonyms are the biggest culprit of ambiguity. one concept needs one canonical term.

## severity: blocker

synonym additions block merge. use the established term.

## .scope

applies to new terms only.

### .the extant-name carve-out

this is the one home of the carve-out; every other term brief cites it here.

- a term already established in the codebase defers to convention: do not flag it
- except a forbidden member of a family (`rule.forbid.mixed-synonym-families`) or a word on the
  overloaded list (`rule.forbid.overloaded-terms`). such a word is rename debt, never a precedent
- an extant hit proves a word is in use, never that it is canonical. a new name reuses the
  canonical word, not the debt (`rule.forbid.terms-coined-before-a-search`)

this rule is the review-time half: it catches a synonym no table knows yet. once found, the synonym joins the family table in `rule.forbid.mixed-synonym-families`, which bites at write.

## .how

1. identify new terms in the blueprint
2. for each new term, search the codebase for synonyms
3. if an established term exists for the same concept, flag it

## .examples

### blocker — synonym addition

blueprint introduces "client" but codebase uses "customer":
- flag: use "customer" instead

blueprint introduces "fetch" but codebase uses "get":
- flag: use "get" instead

blueprint introduces "task" but codebase uses "job":
- flag: use "job" instead

### not a blocker

blueprint uses "brain" which is already established in the codebase:
- no flag: defer to convention

## .see also

- `rule.require.domain-discovery-for-term-proposals` — discover before you propose a new term
- `rule.require.persist-domain-term-evidence` — record the rejected synonyms in the term's etymology file
- `ref.reviewer.dont-bikeshed-terms` — the reviewer's walk of this carve-out
- `rule.require.search-the-extant-vocabulary-before-a-new-term` — the write-time search this rule grades

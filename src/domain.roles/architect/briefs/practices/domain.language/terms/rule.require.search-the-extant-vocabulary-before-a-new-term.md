# rule.require.search-the-extant-vocabulary-before-a-new-term

## .what

before a word enters a brief, rule, escalation, or reply as a term, search the extant vocabulary:
the booted briefs, the briefs of every role the work touches, the code, and any repo glossary.

| the search finds | you |
|---|---|
| a hit | use the extant term |
| a near hit | use it, or argue the difference in the term's own file |
| no hit | the new term owes a domain-terms file (`rule.require.persist-domain-term-evidence`) |

## .scope

prose as well as code: briefs, rules, rule names, route artifacts, escalations, chat replies. and
every kind of word used as a term, not only new coinages:

- **ordinary words** given a narrow sense
- **canon words** from another field, where the house may already name the concept
  (`rule.forbid.terms-borrowed-from-foreign-domains`)
- **admitted synonyms:** a word already in the repo that duplicates the canonical one. presence in
  the repo is not proof of a house term: the extant name stays, a new name uses the canonical word
  (the extant-name carve-out, `rule.forbid.term.addition.synonym`)

## .why

- **the collision and synonym rules were worded for code names and term files.** a reader who writes
  prose does not see that they apply to a brief, an ordinary word, or a word already in the repo
- **a coined word costs every later reader a lookup**, and splits one concept across two words
- **a search is cheap.** a house term is usually one search away

## .the test

per term in the text: what did the search find? name the hit, or the proof of no hit. no search on
record → not ready to offer.

## .example

surf school. 👎 a brief that says "lesson packs are paused" where the school's terms say "frozen".
👍 search "pause" and "freeze", find `freeze`, use it.

## .enforcement

- a term used where an extant canonical term names the concept = **blocker**
- a split or taxonomy invented where an extant one names the same cut = **blocker**
- a new term with no search on record = **nitpick**

## .the checks

- **write-time term check:** where the repo keeps a glossary check and a write hook that runs it,
  the check fails a word with a near hit, and a known synonym, and names the canonical term. this
  package ships neither; the fallback is a search by hand
  (`rhx grepsafe --pattern '<word>' --path src`)
- **the glossary records synonyms:** where a glossary exists, each admitted synonym points to its
  canonical word, so a hit on the synonym fails rather than passes
- **reviewer:** the lane that reviews new briefs flags synonyms of extant terms

## .see also

- `rule.forbid.terms-coined-before-a-search` — the forbid peer
- `rule.require.term-collision-check`
- `rule.forbid.term.addition.synonym`
- `rule.forbid.terms-borrowed-from-foreign-domains`
- `rule.require.rule-names-reviewed-as-term-proposals`
- `howto.review-a-term-proposal`
- demo: `rule.require.search-the-extant-vocabulary-before-a-new-term.demo=a-dozen-words-one-search-away.md`

---

written by human + beaver 🦫

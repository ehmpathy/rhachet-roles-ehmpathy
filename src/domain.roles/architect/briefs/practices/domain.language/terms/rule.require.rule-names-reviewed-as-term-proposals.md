# rule.require.rule-names-reviewed-as-term-proposals

## .what

a rule's name is a set of terms: readers grep it, reviewers grade against it. each word in a new
rule's name goes through the repo's term proposal review (`howto.review-a-term-proposal`) before
the rule reaches a decider.

## .why

- **a name word spreads.** it enters every grep, every `see also`, and every later rule that cites
  the rule
- **the rules written to stop coined words are the likeliest to carry one.** the author is intent
  on the content and skips the name
- **an unreviewed name moves the review to the decider.** the decider should receive a name that
  already passed

## .the test

per word in the rule name: what did the term review find? a house hit → use it. a synonym of a
house term → use the canonical word. no hit → the word owes a term file.

## .example

surf school. 👎 `rule.require.boards-vetted-before-rental`, where the school says "inspected". 👍
the review finds "inspected"; the rule becomes `rule.require.boards-inspected-before-rental`.

## .enforcement

- a rule proposed to a decider with an unreviewed word in its name = **blocker**
- a word in a rule name that is a known synonym of a house term = **blocker**

## .the check

where the repo keeps a glossary check, a write hook on `rule.*.md` can run it over each word in the
name: it flags a word with no house hit (with the nearest house term), and a known synonym (with
its canonical word). this package ships no such hook; the reviewer runs the term review by hand.

## .see also

- `rule.forbid.rule-names-proposed-unreviewed` — the forbid peer
- `howto.review-a-term-proposal`
- `rule.require.search-the-extant-vocabulary-before-a-new-term`
- demo: `rule.require.search-the-extant-vocabulary-before-a-new-term.demo=a-dozen-words-one-search-away.md`

---

written by human + beaver 🦫

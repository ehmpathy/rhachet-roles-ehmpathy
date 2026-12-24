# rule.require.search-the-extant-vocabulary-before-a-new-term.demo=a-dozen-words-one-search-away

a demo of the vocabulary rules on a real case: `rule.require.search-the-extant-vocabulary-before-a-new-term`,
`rule.require.rule-names-reviewed-as-term-proposals`, and their forbid peers. a third rule of that
round, on critipath words, lives in the source repo only; its miss is kept below as history.

## .what happened

in one session (the gads prepaid route, 2026-10-26), a driver wrote briefs, rules, and escalations
in prose. it put about a dozen words into them, each with a house term one search away. the collision
and synonym rules were loaded, but worded for code names and term files, so the driver never read
them as rules about prose.

| kind of word | the driver's word | the house term |
|---|---|---|
| new coinage | "sent up" | escalate |
| new coinage | "facts vs deals" split | nature vs nurture |
| new coinage | "per party and side" walk | the walk per kind |
| new coinage | "made" | chosen |
| ordinary word, narrow sense | "sort test" | discriminator |
| ordinary word, left undefined | "source" | none: the rule's whole check turned on it, with no definition |
| canon word | "safety / liveness / twin" | the require / forbid polarity pair |
| admitted synonym | "vet" | review (it had entered the repo's briefs a few days before, so it read as house vocabulary) |
| metaphor | the "load" phrase for a word a check turns on | critipath word |

## .three rules, one miss each

- `rule.require.search-the-extant-vocabulary-before-a-new-term`: no search was run before any of the
  words above entered a brief or a reply
- the critipath-words rule (source repo only): a rule required that an invariant name its "source" and
  never said what counts as one. a paraphrase of the decider and a fulcrum's lean both passed as
  sources, and two guesses went on record as law
- `rule.require.rule-names-reviewed-as-term-proposals`: three rules written to stop coined words
  each carried one in its own name (the "load" phrase for critipath, "vet" for review, a "sort test"
  for discriminator). none passed a term review before the decider saw it, so the decider did the
  review

## .what the fix looked like

- the words above were replaced by the house terms, and "source" got a definition per kind
  (`define.constraint.grain=declaration`, architect)
- "vet" was renamed to "review" in the term proposal howto (`howto.review-a-term-proposal`)
- the rules were rewritten with general bodies, and the real case moved to demos like this one

---

written by human + beaver 🦫

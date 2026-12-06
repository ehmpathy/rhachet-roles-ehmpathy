# S8: ban `function`; `procedure` is the genus, its kinds named

## .said
didnt we already cite helland in a previous behavior for that one?

and lets ensure that we forbid the use of the term 'functional' in favor of 'declarative', given 'function' is so heavily overloaded

honestly, in an ideal world, we can ban the term 'function' overall, given that even in typescript we use arrow functions by requirement. so its always 'declarative operation' or 'imperative operation' or 'procedure' or 'command' or 'endpoint' knawmean?

where operations are kinds of procedures

and enbrief that term hierarchy
and fix forward
no need to change anything no in this pull

just ban it to the term blocklist

and from the current additions

you can in the ban brief explain why declarative replaces functional too

it does right?

or am i offbase

## .settled
- a passage a prior behavior already read from its page is reused, not fetched again
- `function` and its forms are banned through the term blocklist; the ban rule explains why `declarative` replaces `functional`
- `procedure` is the genus; its kinds are `operation` (declarative or imperative), `command`, and `endpoint`, enbriefed as a hierarchy
- extant uses are fixed forward on touch; this pull rewrites only its own current additions

## .landed
| artifact | where |
|---|---|
| helland 2016, reused | the philosophy precedent table; `appendix/5.5.precedent.convergence.md` |
| the ban | `src/domain.roles/mechanic/inits/claude.hooks/terms.blocklist.jsonc`; `src/domain.roles/mechanic/briefs/practices/lang.terms/rule.forbid.term=function.md` (+ `.example=demo`); case41 in `pretooluse.forbid-terms.blocklist.integration.test.ts` |
| the hierarchy | `src/domain.roles/mechanic/briefs/practices/lang.terms/catalog.of=term-kind.term=procedure.md` |
| the current additions, scrubbed | the philosophy brief, `rule.forbid.imperative-escalations.md`, `appendix/5.5.precedent.convergence.md` |

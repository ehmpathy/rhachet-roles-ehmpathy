# rule.require.classifications-name-their-discriminator.demo=five-classes-by-topic

a demo of `rule.require.classifications-name-their-discriminator` on a real case.

## .what happened

a driver split the sources of invariants into five classes by topic: deals, law, facts,
architecture, integrity. with no discriminator, two classes overlapped and one was not a class at
all. the decider found the real cut: nature or nurture, then chosen or imposed (see
`howto.itemize-constraints._ (upstream, architect)`).

the same driver later drew one table whose rows mixed kinds with a source form ("derived"): two
axes in one column. a derived case is not a fourth kind. it takes the kind of its least-fixed
parent (`define.constraint.grain=declaration (upstream, architect)`).

## .which clause each miss broke

| miss | clause |
|---|---|
| five classes by topic, no question named | the set names its discriminator |
| two classes overlap | exclusive |
| one "class" has no item the others lack | exhaustive: it was no class |
| "derived" in the column of kinds | a second axis gets its own discriminator and its own column |

---

written by human + beaver 🦫

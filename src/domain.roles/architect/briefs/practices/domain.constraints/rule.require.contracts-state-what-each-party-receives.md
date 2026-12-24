# rule.require.contracts-state-what-each-party-receives

## .what

a contract, spec, or deal states, for each party, both what it gives and what it **receives while
it keeps its side**. obligations alone are half a contract.

## .why

- **an unstated entitlement has no defender.** every check and invariant is drawn from what is
  written; an entitlement never written gets no row, no test, no reviewer
- **a designer writes what it must never lose.** what the other party must never be denied goes
  unsaid, since no loss to the designer forces it
- **each entitlement is the source of a require polarity**
  (`rule.require.enforcers-cite-both-polarities`)

## .the test

per party: can you finish "while it keeps its side, it gets ___" from the text alone? no → add
the clause before any mechanism is drawn.

## .example

surf school. 👎 "a surfer prepays a pack; each lesson draws one." 👍 add "while his packs cover
lessons, he gets a lesson when he books."

## .enforcement

- a contract with a party whose entitlement is unstated = **blocker**
- a mechanism drawn before the entitlements are stated = **blocker**

## .see also

- `rule.forbid.contracts-with-unstated-entitlements` — the forbid peer
- `rule.require.enforcers-cite-both-polarities`
- `howto.itemize-constraints._` (domain.constraints)
- `define.constraint.kind=guarantee` (domain.constraints): what the provider's contract does, in the consumer's words; this rule adds what each party receives
- lesson: an inventory grown only from caught defects misses whole classes; walk the dimensions instead (`howto.dimensional-decomposition`, domain.discovery)

---

written by human + beaver 🦫

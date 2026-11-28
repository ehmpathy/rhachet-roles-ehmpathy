# tldr

## severity: blocker

a qualifier set (`expected` / `detected`, and any set the glossary declares) is a domain claim:
each member names one sense of one concept. so every op, field, or type that carries one member
has a twin that carries the other, with the same inputs, output shape, and home, or the gap is
declared with its reason. an orphan or a misshapen twin = an absent or misdrawn concept.

---
---
---

# deets

## .what

the test is mechanical, cheap enough for any reviewer, or a grep:

1. list every name that carries a member of a set (`…Expected`, `…Detected`, `expected…`, `detected…`)
2. pair each with its twin: swap the qualifier, keep the rest
3. flag:
   - **orphan:** no twin exists, and no reason is declared
   - **misshapen twin:** the twin exists with other inputs, another output shape, or another home
   - **misplaced word:** a qualifier word on a name that is neither member (it serves both sides, or none)

## .why

- a qualifier set says "one concept, two senses". an orphan says the other sense was never drawn,
  so some caller computes it by hand, inline, unnamed
- a misplaced qualifier hides the raw measure both sides need, under a name that claims one side
- it is the cheapest structural check there is: it needs only the list of names

## .the incident — 2026-11-01, gads route, blueprint 3.3.1

| name | the set check said |
|---|---|
| `getOneLeadPriceExpected` / `getOneLeadPriceDetected` | twins, fine |
| `getOneCostPerLeadSampleRange` | expected side only (the days the expected price rests on); no detected twin: the detected price picked its days inline |
| `getOneDetectedCostPerLead({ over: { range } })` | `detected` on the raw measure that served the expected side too; no `…Expected` twin; and adjective-first |

19 review rounds and a green `glossary.check` passed it. the commander caught it with "why are
these not symmetric?". the fix: one raw measure, `getOneCostPerLead({ of, over })`, and a
symmetric pair, `getOneCostPerLeadExpected({ of, at })` / `getOneCostPerLeadDetected({ of, at })`,
each with its own private day pick.

the commander: "the symetry alone is a clear domain term indicator … that should be clear even for
small brains"

## .enforcement

- an orphan member with no declared reason = **blocker**
- a twin with other inputs, output shape, or home = **blocker**
- a qualifier word on a name that serves both sides = **blocker**
- tool: `rhx domain.operations.lint` (orphan twin)

## .see also

- `rule.forbid.public-steps-of-a-fact` · `rule.require.one-home-per-computation` — the defects an
  orphan usually hides
- `rule.forbid.mixed-synonym-families` — the word-level twin: one word per sense
- upstream: `ehmpathy/rhachet-roles-ehmpathy#1238` (architect, layer 2) · `#1230` (qualifier sets)

---

written by human + beaver 🦫

# rule.require.enforcers-cite-both-polarities

## .what

an enforcer is a guard, gate, quota, breaker, or permission check. each one cites both polarities
on record:

- **forbid polarity:** what it must refuse
- **require polarity:** what it must let through

a false refusal is graded as hard as a missed refusal.

## .forbidden

| ⛔ forbidden | ✅ instead |
|---|---|
| a refusal condition with no "never refuses while ___" on record | write the require polarity from the entitlement it protects |
| a false refusal graded "conservative" | grade it as hard as a missed refusal |
| a refusal one input can trip while the party keeps its side | judge the input the entitlement names, at its grain |
| a design option judged against one polarity | judge it against both |

## .why

- **the forbid polarity alone is met by an enforcer that refuses everyone.** the require polarity
  alone is met by one that lets everyone through. only the pair pins it
- **an enforcer drawn from one party's risk sees only its misses.** a false refusal reads as
  "conservative", so no review flags it
- **fail-closed is right for your own faults, wrong for a party that keeps its side.** to refuse on an
  outage is safe; to refuse a party owed service is a breach
- **the same principle as a rule that states both its require and its forbid polarity**, one
  scale down: rules there, enforcers here
- **each entitlement is the source of a require polarity**
  (`rule.require.contracts-state-what-each-party-receives`)

## .the test

per enforcer: state "it refuses when ___" (forbid polarity) and "it never refuses while ___"
(require polarity, from the entitlement it protects). then per input: can this input alone trip a
refusal while the require polarity stands? yes → the enforcer is wrong. one polarity absent →
not ready for review.

## .example

surf school. forbid polarity: the desk refuses a lesson to a surfer with no pack left. require
polarity: a surfer whose live packs, summed, cover a lesson gets one. a desk that refuses when the
oldest pack is spent breaks the require polarity.

## .enforcement

- an enforcer with only one polarity on record = **blocker**
- a design option judged compliant against one polarity alone = **blocker**
- a refusal one input can trip while the require polarity stands = **blocker**

## .see also

- `rule.require.contracts-state-what-each-party-receives`
- `howto.itemize-constraints._` (domain.constraints)
- `rule.forbid.guards-that-open-on-their-own-failure`
- `define.constraint.grain=enforcement` · `rule.require.invariant-before-operation` (domain.constraints): a guard that misses a break; this rule adds the false refusal
- lesson: an inventory grown only from caught defects misses whole classes; walk the dimensions instead (`howto.dimensional-decomposition`, domain.discovery)

---

written by human + beaver 🦫

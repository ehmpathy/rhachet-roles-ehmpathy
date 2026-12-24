# tldr

## severity: blocker

every design descends from a premise — a goal or assumption that made it necessary. when a signal
points at the design, go to its premise; when the premise is wrong or moves, re-derive every design
that rests on it. never patch a descendant to fit.

three signals send you to the premise:

1. a design is named defective
2. two or more open questions arise, and every option of each is odd
3. a premise flips

---
---
---

# deets

## .the steps

1. name the premise: what goal or assumption made this design necessary?
2. check it against the house law and the request
3. list every design that rests on it — each one carries the same defect, or the same flip
4. premise wrong or moved → re-derive each from the boundary: ask "should this exist?" before
   "who writes it?"; delete what no longer earns its place
5. premise sound → only then repair the one design

## .the tells

- **a smaller copy of the defect.** a fix that is the named defect in a smaller box — a cache for a
  copy, a short expiry for a long one, an alarm beside the bypass — kept the premise
- **odd options everywhere.** a sound premise yields few questions with plain options. a wrong one
  yields many, and each option trades one oddity for another
- **a rename for a removal.** a field patched to a new unit, or renamed after a premise flips,
  survived a walk it never got

## .why

each later design cites the decision, not the premise beneath it. when the premise moves, no mark
shows which descendants rested on it, and a patch is cheaper than the walk — and passes every
check of shape.

## .the record

before an edit, each premise flip or premise cut records one line per design it touches: the
design, the premise it named, kept or cut, and why.

## .demo

a surf school runs prepaid lessons, modeled as "the balance is debited by instructor hours". open
questions pile up: what does the surfer see between lessons? does a no-show cost him? how much
does a cancelled lesson refund, if the hours ran over? every option is odd.

the shared premise: the balance is debited by the school's cost, not by what the surfer bought.
re-derived to "debited per lesson, at the posted price", all three questions close. the hours
field, the overrun refund, and the no-show fee each rested on the old premise; none survives the
"should this exist?" ask.

## .enforcement

- a fix for a named defect with no premise named = **blocker**
- a fix that keeps the premise of a named defect = **blocker**
- two or more odd-option questions sent to a human with no premise check = **blocker**
- a premise flip or cut with no list of the designs that rest on it = **blocker**
- a descendant patched to fit, with no "should this exist?" on record = **blocker**

## .see also

- `rule.require.solve-at-cause` (architect) — the general law; this rule names the usual cause, a
  premise, and the signals that point to it
- `rule.always.ask-whether-before-who` (architect) — the premise check at a boundary: ask whether a fact should cross at all before who owns it

---

written by human + beaver 🦫

# tldr

## severity: blocker

a fix is done only when its new form passes, on the rule's reason, every rule it touches. "the old
form is gone" is no pass. this stands whoever proposed the fix: a reviewer's suggested cure is a
proposal, vetted like your own; the reviewer found the defect, not the cure.

---
---
---

# deets

## .what

before a fix lands, write one line per rule it applies or touches:

> **"the new form passes `<rule>` because `<the rule's reason applies here>`"**

a line that cannot name the reason means the fix is not done. the rules it touches include the
rule it was made to satisfy, that rule's near peers, and any architecture rule the new form could
break (a second home of a fact, a fallback, a bypass, a write outside the owner).

a type or term fix also cites the territory read: the extant term cluster, the code, or the prior
verdict that already names the dimension. a second name of a dimension the domain already named is a
synonym, not a fix.

## .the two polarities

- **require**: one reason line per rule the fix touches, written before it is called done
- **forbid**:
  - a fix that passes the rule's letter and skips its reason
  - a reviewer's cure applied whole, unvetted, because its defect report was right
  - a batch fix (a sweep, a bulk replace) that copies one unvetted new form into many files

## .why

a fix is written in the shadow of the defect it cures. attention sits on "remove the bad form", so
the new form passes unread, and the fixer feels done the moment the old form is gone. that is the
moment the new form gets its least scrutiny. a cure a reviewer suggests gets even less: it arrives
beside a true defect report, and reads as part of it.

## .the test

> **after the fix: run every rule the fix touches against the new form. does it pass on the rule's
> reason, or only because the old form is gone?**

## .enforcement

- a reason line that cites the old form's absence as the reason = **blocker**
- a reviewer's cure applied with no check against the architecture rules = **blocker**
- a batch fix that copies an unvetted new form = **blocker**
- a fix with no reason line per rule it touches = **nitpick**

## .see also

- `lesson.a-type-swap-is-not-a-dimension-walk` (architect)
- `rule.always.bear-every-self-review` (driver): the general form — each review names what it found and what it settled
- `rule.require.test-covered-repairs` (mechanic): the fix also owes a test that is red without it
- demo: `rule.require.vet-the-fix-against-the-reason.demo=letter-only-fixes.md`

---

written by human + beaver 🦫

# lesson.a-type-swap-is-not-a-dimension-walk

## .the lesson

> **to change a field's type is not to understand its dimension.** a boolean replaced by a
> two-value enum, or by a three-value enum of new words, is the same unexamined guess in new
> clothes. the cure for a flag is a walk of the domain, never a swap of the type.

## .what happened — two instances, one hour

a surf school had just ruled boolean flags out of every durable boundary, and three depths of rules
were written for it. then, in the same session:

| # | the flag | the "fix" | why it failed |
|---|---|---|---|
| 1 | `isFinal: boolean` on a lesson-revenue contract | `finality: 'PROVISIONAL' \| 'FINAL'` | the key is FINAL as a noun; two values, one pole and its absence. the dimension — why revenue for a period may still change — was never walked |
| 2 | `isLessonPaidFromPass` | `getOneLessonSettlement → 'INVOICE' \| 'PASS_DRAW' \| 'DIRECT_PAY'` | the dimension was already walked and ruled: payment terms, named by when the money moves (`afterpaid`, `prepaid`). the new values named mechanisms (an invoice, a draw), which the ruled term already rejected as `invpaid`; and "settlement" collides with `getOnePassDrawSettlement` |

a reviewer caught instance 1 at once: a key named after one of its own values is a term smell, and
the author who wrote it should have seen it unprompted.

## .why it was not noticed — three layers down

1. **the fix answered the rule's letter.** the rule said "no boolean on a contract". the eye
   checked for `boolean` and found none. the rule's reason — "a dimension has more than two values;
   walk it" — was never run against the new form
2. **attention lives on the old form.** a fix is written to remove a defect; the moment the defect
   is gone, it feels done. the new form is the least-read text in the change. a batch tool
   (sedreplace) then copied the unread form into five files, and each copy lent false confidence
3. **generation beat discovery, again.** both times the new form was invented at the keyboard:
   a nominalization (`isFinal` → `finality`), and a fresh word family (`INVOICE · PASS_DRAW ·
   DIRECT_PAY`). neither read the territory first. instance 2 is the sharper miss: the term
   cluster for this exact dimension sat in `domain.terms/`, booted in the catalog, ruled weeks ago

## .the rules this lesson backs

- `rule.forbid.dimensions-named-after-an-ordinal` — a key named after one of its values = not understood
- `rule.require.vet-the-fix-against-the-reason` — two clauses: a fix passes on the reason, not the
  absence; and one reason line per rule, with a territory cite (it absorbed its forbid twin,
  `fixes-unvetted-against-the-rule-they-apply`)
- `rule.require.term-choice-cites-its-home` — the cite of a new term's home in the territory
- `rule.forbid.term-proposals-without-a-territory-read` — instance 2 broke it

## .the habit

when a rule fires on a flag:

1. **find the dimension** — what varies? read the term clusters, the code, the ruled fulcrums
2. **if the domain already named it, use that** — the fix is often a read of an extant fact
3. **if not, walk it** — every value, each with its source. the name falls out of the walk
4. **if the walk is not possible now, say so** — mark it open; never paper it with a guessed enum
5. **then re-run the rule on the new form, on its reason**

---

written by human + beaver 🦫

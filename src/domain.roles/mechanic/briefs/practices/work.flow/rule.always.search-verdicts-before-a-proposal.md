# tldr

## severity: blocker

a settled verdict binds until a new verdict replaces it. before you propose a design, a term, or a
fix, search what is already decided; a proposal that contradicts a verdict relitigates it.

and a correction binds only once it is written down: each one lands in the durable record the
round it is made, or it will be relitigated.

---
---
---

# deets

## .what counts as a verdict

| source | carries |
|---|---|
| the house rules | what is required or forbidden |
| the term definitions | what each word means, and what it may not mean |
| the decision log of the work at hand | the forks already decided, and by whom |
| the request itself | what was asked, in the requester's words |

## .the steps

1. name the axes the proposal touches (ownership, failure, a term, a boundary)
2. search the verdicts on each axis
3. a verdict found → follow it, and cite it in the proposal
4. none found → propose, and log the proposal as an open decision

## .how a correction is kept

each correction lands, the round it is made, in:

- a rule, where it forbids or requires
- a term definition, where it settles a word
- the decision log, marked decided and by whom

a correction that lives only in the conversation is gone by the next session.

## .demo

a surf school rules that its reservation service may not keep its own copy of the lesson calendar;
the calendar service owns it. the next proposal offers the reservation service a cached read of the
calendar. same question, one step later: a cache is a copy. the verdict on copies already settled
it.

## .enforcement

- a proposal that contradicts a verdict, with no new verdict cited = **blocker**
- a correction left only in the conversation = **blocker**

## .see also

- `rule.forbid.relitigation-of-ruled-names` (architect) — the same law, for names
- `rule.forbid.questions-the-territory-answers` — verdicts are its source 3
- `rule.always.reuse-pavement-before-improvise` (learner) — the same search, for any prior artifact

---

written by human + beaver 🦫

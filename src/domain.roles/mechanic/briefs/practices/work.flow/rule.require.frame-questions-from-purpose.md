# tldr

## severity: blocker

re-ask every question about a mechanism in terms of what the mechanism is FOR, before you answer
it or pass it on. the phrase the question arrived in — a reviewer's, a ticket's, your own — shows
where it was found, never the frame it must be asked in.

- require: state the purpose in one sentence, then re-ask the question from it
- forbid: an answer, or a question passed on to a human, in the terms the question arrived in

---
---
---

# deets

## .why

- a mechanism question hides its answer: "which one does it pick?" has many answers; "what must it
  protect?" usually has one
- the purpose exposes deletion: once it is plain, a coarser rule, or no mechanism at all, often
  makes the question moot
- your own design anchors you: a question about a mechanism you wrote invites its defense
- a structure has one purpose and many consumers: "does X need it?" is a narrow question that
  sounds like a whole one. judge whether a structure exists by its purpose, never by one
  consumer's use of it; drop a consumer's need and the purpose, and the structure, stand

## .the test

1. name the mechanism
2. state its purpose in one sentence, from the requirement it serves
3. re-ask the question in terms of that purpose
4. ask what deletion, or what coarser grain of judgment, makes it moot
5. only then draw options

## .demo

a surf school sells lesson packs. the question arrives: "a surfer has two live packs — which
does a lesson draw from?" its purpose: a surfer with lessons left gets his lesson. re-asked: "when
is a surfer turned away?" — when his lessons across all live packs reach zero. the per-pack pick
no longer decides the outcome, so it needs no answer.

the same school reserves a slice of each surfer's balance per use (lessons, boards, wetsuits).
👎 "the lesson desk can read the whole balance, so its reservation is not needed" — judged by one
consumer. 👍 "the reservation splits one balance across uses, so no two desks spend the same
dollar" — judged by purpose; kept.

## .enforcement

- a question answered or passed on to a human with no purpose stated = **blocker**
- a structure deleted, or proposed for deletion, on one consumer's need with no purpose stated = **blocker**
- no "what makes it moot?" asked = **nitpick**

## .see also

- `rule.forbid.questions-the-territory-answers` — the next filter, once the question is framed
- `rule.always.raise-a-blocker-a-taken-cannot-close` (driver) — a question that does reach a human carries the levers spent and a runnable ask; options come after the frame

---

written by human + beaver 🦫

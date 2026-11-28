# tldr

## severity: blocker

never add a domain object whose only job is to give a code branch a flag to read.

model what happened in the world. if a branch needs a state, find the extant fact that already
implies it.

---
---
---

# deets

## .what

a **mechanism-shaped domain object** = an entity or event invented so a check has a row to read: an
"exit", an "awaited", a "lock reason", a "paused" flag. the domain expert would never name it; it
exists because a code path wanted a boolean.

the rule: a domain object names a fact the domain already records. a status a branch needs is
derived from those facts, by a transformer or as the entity's own materialized status; never kept
as a separate object or flag of its own.

## .why

- **it duplicates truth.** the invented object restates what other facts already say — and the two
  can disagree. which one is right after a partial failure?
- **it grows a lifecycle no one asked for.** an "exit" needs a create, a clear, a retry, a cleanup,
  each a code path and a failure surface
- **it hides the real model.** readers learn the mechanism's vocabulary instead of the domain's, and
  the next design builds on the wrong nouns
- **it signals a design that started from the code.** "what does this check need to read?" is the
  wrong first question; "what happened?" is the right one

## .not a flag: the owner's lifecycle status

an entity's own `status`, implied by its facts, committed with each fact, and moved only by a
guarded edge, is no mechanism (`rule.require.materialized-entities`,
`rule.require.guarded-status-transitions`). it is the conclusion of the facts, and every live read
reads it; a replay of the facts on each read is forbidden (`rule.forbid.replay-on-read`). this rule
bans a separate object or flag invented beside the facts, never the entity's own status.

## .the test

for each proposed object, ask:

1. **would a domain expert name this unprompted?** a bookkeeper names a refund; no bookkeeper names
   a "lesson pack exit"
2. **remove it — what fact is lost?** if every state it carries is derivable from other facts, it
   carried no fact
3. **what would we tell a customer happened?** that sentence names the real facts

## .how

1. write the narrative: what happened, in the domain's words
2. list the facts that narrative records — each one a candidate object
3. for each status a branch needs, derive it from those facts: a transformer over them, or the
   status the owner's entity materializes from them
4. only if a real fact is absent, add it — named as the fact, not the flag

## .examples

### 👎 bad — exits invented to feed a branch

```
LessonPackExit   surfer, closes, requestedAt              ← so the desk check can see "paused"
RentalPlanExit   surfer, requestedAt, pausedAt, settleBy  ← so the desk check can see "paused"
pause reasons: 'exit-from-pack', 'exit-from-rental-plan'
```

### 👍 good — the facts the world records

```
leave a lesson pack   = a refund      → a refund ledger record, evidence = the payment refund
                                        → balance reads zero → the desk pauses the surfer's lessons
leave a rental plan   = new terms     → a RentalPlanTerms update (a new version)
                                        → the issued deposit card's own state says when it retires
```

two objects, two pause reasons, and their whole lifecycle gone — the derived reads already carried
the answer.

## .enforcement

- a domain object whose fields are all derivable from other facts = **blocker**
- a domain object a domain expert would not recognize, added to feed a branch = **blocker**
- a flag field set beside the facts, where a transformer or the entity's own status would serve =
  **blocker** (the same defect as a flag object, one field smaller)

## .see also

- `def.domain-discovery` (architect) — discover, not invent; the map is not the territory
- `rule.forbid.root-facts-hidden-in-derived-views` — the twin: no real fact hidden in a view; this
  rule: no fake fact made into an object
- `philosophy.entities-are-materialized-from-events` (domain.events) — the entity is the conclusion of its facts
- `rule.require.materialized-entities` · `rule.require.guarded-status-transitions` — where a lifecycle status lives

# rule.forbid.consumer-shaped-contracts.example=positive.membership-read-from-the-commitment

invented, at a surf school. grain: service · way: read · leak: none.

## .the case

svc-lessons must know which surfers are lesson students, to group them by skill.

```ts
// svc-credits, for svc-lessons: a contract already there
getOneLessonCredit({ surfer, intendedFor: 'lessons' }) → credit | absent
```

a surfer is a lesson student when the surfer bought credits and set a portion aside for lessons. svc-lessons already reads that credit at each decision, so the question needs no new contract.

a walk-in surfer pays at the beach and has no credit; the same read answers `notRequired` for that surfer.

the planner groups and filters its own surfers, inside svc-lessons.

## .why it is sound

- the contract carries a commitment, the credit, which any caller can use
- the planner's selection stays in the planner
- no surface opened

## .see also

- `rule.forbid.consumer-shaped-contracts`
- `rule.forbid.consumer-shaped-contracts.example=negative.a-member-list-shaped-for-one-planner.md`
- `rule.require.membership-derived-from-the-commitment` (domain.objects/shape)

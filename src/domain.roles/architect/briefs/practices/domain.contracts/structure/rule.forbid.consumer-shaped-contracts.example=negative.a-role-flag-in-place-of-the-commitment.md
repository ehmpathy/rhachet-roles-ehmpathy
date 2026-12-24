# rule.forbid.consumer-shaped-contracts.example=negative.a-role-flag-in-place-of-the-commitment

invented, at a surf school. grain: service · way: read · leak: derived.

## .the case

svc-lessons must know which surfers are lesson students. a member list shaped for its planner was refused. the next offer:

```ts
// svc-surfers, for svc-lessons
isLessonStudent({ surfer }) → boolean
```

## .why it breaks the rule

- svc-surfers keeps no student fact. "student" is svc-lessons' own word and its own record
- a role flag over a fact: some part must set it, keep it in sync, and decide what it means
- svc-surfers does not own the rule that computes it, so it is a derived view, and a boolean on a durable boundary besides (`rule.forbid.derived-views-across-durable-boundaries`)

## .see also

- `rule.forbid.consumer-shaped-contracts`
- `rule.forbid.consumer-shaped-contracts.example=positive.membership-read-from-the-commitment.md`
- `rule.require.membership-derived-from-the-commitment` (domain.objects/shape)

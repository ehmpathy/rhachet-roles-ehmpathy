# rule.forbid.consumer-shaped-contracts.example=negative.a-member-list-shaped-for-one-planner

invented, at a surf school. grain: service · way: read · leak: in.

## .the case

svc-lessons must know which surfers are lesson students, to group them by skill.

```ts
// svc-surfers, for svc-lessons
getOneSkillGroup({ surfer }) → { group }
getAllGroupMembers({ in: { group }, except: { surfer } }) → { members: RefByUnique<Surfer>[] }
```

## .why it breaks the rule

- `except: { surfer }` makes sense to no caller but the lesson planner: the consumer's algorithm, built inside the producer
- skill groups and lesson enrolment are svc-lessons' own mechanics, now frozen into a contract between two services
- svc-surfers must change each time the planner changes how it selects

## .see also

- `rule.forbid.consumer-shaped-contracts`
- `rule.forbid.consumer-shaped-contracts.example=negative.a-role-flag-in-place-of-the-commitment.md` — the "fix" that still breaks it
- `rule.forbid.consumer-shaped-contracts.example=positive.membership-read-from-the-commitment.md`

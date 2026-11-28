# demo.contract-surface case=1 — membership derives from the commitment: no new contract

law: `rule.forbid.consumer-shaped-contracts` · `rule.require.hermetic-subdomains` ·
`rule.require.membership-derived-from-the-commitment`

walk: service · read · in-leak, then derived view

## 👎 bad

a surf school. svc-lessons must know which surfers are lesson students, to group them by skill.

```ts
// svc-surfers, public, grant: svc-lessons
getOneSkillGroup({ surfer }) → { group }
getAllGroupMembers({ in: { group }, except: { surfer } }) → { members: RefByUnique<Surfer>[] }
```

- `except: { surfer }` means naught to any caller but the lesson planner: the consumer's
  algorithm, built in the producer (an in-leak)
- skill groups and lesson enrolment are svc-lessons' own mechanics, frozen into a cross-repo contract

## 👎 also bad — the "fix" that still smells

```ts
// svc-surfers, public
isLessonStudent({ surfer }) → boolean
```

- svc-surfers keeps no student fact; "student" is svc-lessons' own word and record
- a role flag over a fact: someone must set it, keep it in sync, and decide what it means

## 👍 good

```ts
// svc-credits, public, grant: svc-lessons — already extant
getOneLessonCredit({ surfer, intendedFor: 'lessons' }) → credit | absent
```

the definition: a surfer is a lesson student when the surfer bought credits and set a portion
aside for lessons. svc-lessons already reads that credit at each decision. so the question
needs **no new contract**: membership is a live lesson credit, or terms that require none. a
walk-in surfer pays at the beach and has no credit, and the same read answers `notRequired` for
that surfer.

the planner groups and filters its own surfers inside svc-lessons.

## .seen in

a surfer service offered a group lookup and a group-member list, then a role flag, so a peer
service could place a surfer in a cohort. a credit read the contract already carried answered it;
a pay-as-you-go surfer reads `notRequired`.

---

written by human + beaver 🦫

# rule.forbid.redeclared-domain-objects-across-services.example=negative.a-student-declared-again-to-vet-an-instructor

a zoom-in of `rule.forbid.redeclared-domain-objects-across-services`: the same entity, declared again. surf school, invented. the sound form of this case is `…example=positive.student-and-instructor-reffed-but-distinct`.

## .the case

kai, a student of two seasons, applies to teach. `SvcStaff` must see kai's record as a learner to vet the application. `SvcLessons` owns that record.

## .what was built

```ts
// in SvcStaff/domain.objects/Student.ts
interface Student { uuid: string; levelsPassed: string[] }
class Student extends DomainEntity<Student> implements Student {}

// in SvcStaff: on each LevelPassedEvent, upsert the local Student
// in SvcStaff: vet from the local copy
const student = await context.daoStudent.findByUuid({ uuid: instructor.studentUuid });
const isReady = isEligibleToTeach({ levelsPassed: student.levelsPassed });
```

`SvcStaff` declared its own `Student`, a trimmed twin, fed it from events, and decides from it.

## .the test, applied

*does `SvcStaff` keep a lifecycle of its own for kai as a learner?* no. who is enrolled and what each has passed are `SvcLessons`'s rules. so this is the same entity, declared again.

## .what it cost

- `SvcLessons` revokes a level after a review. `SvcStaff`'s twin has no such event in its handler, and kai is vetted on a level kai no longer has
- the next author reads `Student` in `SvcStaff/domain.objects/` as `SvcStaff`'s own, and adds `teachesFrom` to it. the school now has two students that disagree
- the ownership registry lists `Student` once; the code has it twice

## .the cure

1. delete `SvcStaff`'s `Student`, its dao, and its event handler
2. `Instructor` keeps `student: Ref<typeof SvcLessons.Student>`
3. the vet reads the owner at the moment it decides: `context.svcLessons.getOneStudent({ by: { ref: instructor.student } })`
4. `SvcStaff` persists only its own conclusion: the instructor is vetted

## .see also

- `rule.forbid.redeclared-domain-objects-across-services` — the rule
- `rule.forbid.mirrors-of-intra-org-resources`, `rule.require.read-the-owner-at-decision-time` (domain.objects/owner) — the same defect, in persisted data

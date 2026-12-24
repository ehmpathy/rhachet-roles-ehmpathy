# rule.forbid.redeclared-domain-objects-across-services.example=positive.student-and-instructor-reffed-but-distinct

a zoom-in of `rule.forbid.redeclared-domain-objects-across-services`: the line between the same entity declared again and an entity of its own. surf school, invented.

## .the case

kai took lessons at the school for two seasons. this year kai applies to teach. the school wants to see kai's record as a learner before it says yes: which lessons, which levels passed, how recently.

one person, two domains:

- `SvcLessons` owns learners: who is enrolled, what each has passed
- `SvcStaff` owns the people who teach: who is certified, who is on the roster

## .the two entities

| | `SvcLessons.Student` | `SvcStaff.Instructor` |
|---|---|---|
| what it is | kai, as a learner | kai, as a teacher |
| its owner | `SvcLessons` | `SvcStaff` |
| its lifecycle | `ENROLLED → ACTIVE → LAPSED` | `APPLIED → VETTED → CERTIFIED → ROSTERED → RETIRED` |
| its rules | a level is passed once its lesson is attended and signed off | a certificate is current; a rostered instructor has a vetted application |
| its own fields | levels passed, lessons attended | certificates, pay grade, roster availability |
| how it points at the other | none | `student: Ref<typeof SvcLessons.Student> \| null` (null: an instructor who never learned here) |

two lifecycles that move apart: kai can lapse as a student and stay rostered as an instructor. so `Instructor` is an entity of its own, in `SvcStaff`'s own word.

## .how the instructor is made

```ts
// in SvcStaff: an application to teach
const instructor = await genInstructor({ student: { uuid: kai.studentUuid } }, context);
// → Instructor { status: 'APPLIED', student: { uuid }, certificates: [] }
```

`SvcStaff` creates its own entity and keeps the ref. no field of the student is copied in, and no cast turns one into the other.

## .how the pedigree is read

```ts
// in SvcStaff: vet the application
const student = await context.svcLessons.getOneStudent({ by: { ref: instructor.student } });
const isReady = isEligibleToTeach({ levelsPassed: student.levelsPassed });
await setInstructorAsVetted({ instructor, isReady }, context);
```

the record as a learner stays with its owner. `SvcStaff` reads it at the moment it decides, types it by the owner's type (`SvcLessons.Student`), and persists only its own conclusion: the instructor is vetted.

## .what each rule says of it

| rule | verdict |
|---|---|
| `rule.forbid.redeclared-domain-objects-across-services` | sound: `SvcStaff` declares no `Student`. it declares `Instructor`, an entity with its own lifecycle, and refs the student |
| `rule.require.native-terms-per-bounded-context` (domain.language/terms) | sound: `Instructor` is `SvcStaff`'s native word. it is not rename debt for `Student` |
| `rule.forbid.mirrors-of-intra-org-resources` (domain.objects/owner) | sound: no copy of `levelsPassed` is persisted in `SvcStaff` to decide from |
| `rule.require.read-the-owner-at-decision-time` (domain.objects/owner) | sound: the vet reads `SvcLessons` when it decides |

## .not only people

the same line runs through a subject that is no person. one surfboard is a `RentalBoard` in `SvcRentals` (`AVAILABLE → RESERVED → OUT → RETURNED`) and an `InsuredAsset` in `SvcInsurance` (`COVERED → CLAIMED → WRITTEN_OFF`). the insured asset refs the rental board; a claim reads the board's rental record from its owner. related, reffed, distinct.

## .the test, applied

*does this service keep a lifecycle of its own for it?*

- `SvcStaff`, for kai as a teacher: yes → `Instructor`, its own entity, with a ref
- `SvcStaff`, for kai as a learner: no → no declaration; a ref, and a read of `SvcLessons`

## .see also

- `rule.forbid.redeclared-domain-objects-across-services` — the rule, and `.the same entity, or an entity of its own`
- `rule.require.native-terms-per-bounded-context` (domain.language/terms) — each entity in its owner's word
- `define.contract-translation` — why no translation sits between two services of ours

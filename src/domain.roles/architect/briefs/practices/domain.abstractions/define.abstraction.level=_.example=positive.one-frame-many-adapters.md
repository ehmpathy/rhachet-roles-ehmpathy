# define.abstraction.level=_.example=positive.one-frame-many-adapters

a zoom-in of `define.abstraction._`: the frame level, demonstrated. surf school, invented.

## .the case

the school syncs three of its resources to three suppliers: instructors to a payroll vendor, boards to an insurer, lesson slots to a calendar vendor. (a lesson slot is the school's own noun: one time a lesson can be booked.)

## .before: two instances, no frame

the first two syncs were each written alone.

| | instructors → payroll | boards → insurer |
|---|---|---|
| how it learns of a change | polls every hour, keeps a cursor | takes a webhook |
| how it finds the remote record | by the vendor's id, kept in a side table | by serial number, compared by hand |
| how it writes | upsert | insert, then a patch on conflict |
| what a retry does | converges | duplicates a policy |

one pattern, two designs. each has the defects its author did not think of, and a reader of one learns naught about the other.

## .the frame, found from the two

set side by side, both are: a remote resource, declared in our terms, read by a natural key, written so a retry converges. that pattern is declastruct. its suppliables:

| suppliable | kind of shape | its constraints, for every instance |
|---|---|---|
| the declared entity | construct | a `unique` natural key; a `primary` key for refs |
| the cast | contract | their response → our entity; fail loud on an invalid one |
| `get` | contract | by primary, unique, or ref; absent → null |
| `set` | contract | findsert or upsert by the unique key; a retry converges |

## .after: three adapters of one frame

| suppliable | instructors → payroll | boards → insurer | lesson slots → calendar |
|---|---|---|---|
| declared entity | `DeclaredPayrollWorker`, unique by `email` | `DeclaredInsuredBoard`, unique by `serial` | `DeclaredCalendarSlot`, unique by `lesson` + `startsAt` |
| cast | `asDeclaredPayrollWorker` | `asDeclaredInsuredBoard` | `asDeclaredCalendarSlot` |
| `get` | `getOnePayrollWorker` | `getOneInsuredBoard` | `getOneCalendarSlot` |
| `set` | `setPayrollWorker` | `setInsuredBoard` | `setCalendarSlot` |

twelve shapes: three constructs, nine contracts. the frame chose their number, their names, and their rules. each author designed only the inside of four suppliables.

## .what the frame bought

- the duplicate policy cannot recur: every `set` converges, by the frame
- the third sync was not designed. its four suppliables were supplied
- a reader who knows one adapter can read all three
- a reviewer checks an instance against the constraints and the suppliables, not against taste

## .frame vs shape, in this case

| | here |
|---|---|
| the frame | declastruct: one, with four suppliables |
| its mechanisms | instantiation: by declaration for the resource, as an adapter for the supplier · enforcement: the type, and the host · registration: by enumeration, the list of resources handed to the host |
| the shapes | `DeclaredInsuredBoard`, `getOneInsuredBoard`, and ten more: one per concept |
| the adapter move | one adapter per supplier, each with the same four suppliables supplied |
| the decomposition left | inside each suppliable: which fields the entity has, which key is natural |

## .see also

- `define.abstraction.level=frame._` — the term
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter` — the tactic
- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation` — the third sync, taken as given
- `philosophy.frame-driven-architecture` — the second instance is the cue
- `rule.prefer.declastruct` (mechanic) — the frame itself

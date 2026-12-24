# define.abstraction.level=_.example=positive.a-declaration-frame-that-admits-a-step

a zoom-in of `define.abstraction.level=frame._`: a declaration frame, read against the construct. a real case: `sql-schema-control`, from its readme.

> "Declarative database schema management. Provision, track, sync, and modify your database schema with plain, version controlled, sql." — the sql-schema-control readme ✅

## .the frame, by its construct

| attribute · mechanism | in sql-schema-control |
|---|---|
| constraints | plan before apply; every definition is tracked; the live database is compared to what is declared; a resource no one declared is reported |
| suppliables | one control config (language, dialect, connection), and a list of definitions, each a path to plain sql |
| instances | each repo's `schema/control.yml`, with the sql files it lists |
| instantiation | by declaration: the author writes what the schema is, and no code that applies it |
| enforcement | structural, by abstraction: the host, through `plan`, `apply`, `sync`, `pull` |
| registration | by enumeration: the `definitions` list. a sql file no entry names is not applied |

```yml
# schema/control.yml — after the readme's example
language: postgres
dialect: 10.7
connection: ./control.connection.js
definitions:
  - type: change
    path: './init/service_user.sql'
    exid: 'init_20190619_1'
    reappliable: false
  - type: resource
    path: './definitions/tables/notification.sql'
```

the author supplied the suppliables. when each statement runs, in what order, and whether it ran before are decided by the host, once, for every repo.

## .two kinds of definition, on one axis

| | a `resource` | a `change` |
|---|---|---|
| the author declares | the end: what the table, the procedure, or the view is | a step: a set of sql statements to run |
| the host | compares the declared end to the live database, and says how they differ | records that the step ran, and whether its text is still the same |
| a second apply | converges: no difference, no work | skipped, by the record |
| who knows how to get there | the host | the author, who wrote the statements |

> "Changes are simply sets of sql statements that you wish to apply to the database." — the readme ✅

> "Resources are DDL created "resources" that we can track and "sync" with your checked in code." — the readme ✅

a resource is a declared end. a change is a declared step: it is data the host can list and check, yet the how is still the author's.

## .what it teaches

- **a declaration frame can admit a step where no end can be declared.** a user to create once, a record of seed data, a one-time repair: none has a live form to compare. the frame does not refuse them, and does not pretend they converge. it gives them a second kind, with weaker constraints, named apart
- **the weaker kind is kept visible.** `type: change` is on the page, with its `exid` and `reappliable`. a reader sees at a glance which definitions the host converges and which it only remembers
- **prefer the declared end.** what can be a resource is a resource; a change is the exception, with a reason (`philosophy.declarative-converges-imperative-escalates`, domain.operations)

✅ = read in the package's readme, on its main branch.

## .see also

- `define.abstraction.level=frame._` — the construct of a frame
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration` — the tactic
- `rule.require.declarative-convergence` (domain.operations/convergence) — declare the end

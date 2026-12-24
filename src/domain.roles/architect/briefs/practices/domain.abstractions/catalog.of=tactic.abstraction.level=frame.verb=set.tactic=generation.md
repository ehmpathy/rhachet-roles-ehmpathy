# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=generation

a member of `catalog.of=tactic.abstraction._`. level `frame`: an instance is emitted from a template.

## .the move

put the constraints of a frame in a template, and let a generator supply its suppliables from a declaration. the frame and its instantiation ship as one: the author declares what they want an instance of, runs one command, and the instance is there. no author writes it.

```ts
// codegen.dynamodb.dao.ts — after the dynamodb-dao-generator readme
import { DeclaredDaoSpecification, DeclaredOutputDirectories } from 'dynamodb-dao-generator';
import { Sensor, Address } from './src/domain';

export const directories: DeclaredOutputDirectories = {
  terraform: `provision/aws/product`,
  dao: `src/data/dao`,
};

export const specifications: DeclaredDaoSpecification[] = [
  {
    domainObject: Sensor,
    supplementalIndexes: [
      { filterByKey: ['addressUuid'] },
      { filterByKey: ['ownerUuid'], sortByKey: ['createdAt'] },
    ],
  },
  { domainObject: Address, supplementalIndexes: [{ filterByKey: ['postal'] }] },
];
```

```sh
npx dynamodb-dao-generator generate
```

`Sensor` and `Address` now each have a dao (`findByUuid`, `findByUnique`, the casts to and from the database object) and a terraform file for their table. the thought was spent once, in the template.

## .two frames, one command

| | the frame the author supplies | the frame the generator supplies |
|---|---|---|
| what it is | a specification: which objects get a dao, and how each is indexed | the instance itself: a dao, and its table |
| its suppliables | `domainObject`, `supplementalIndexes`, the output directories | the domain object, and its indexes |
| its constraints | the type `DeclaredDaoSpecification` | the queries every dao has, and how each is written |
| instantiation | by declaration | by generation |
| enforcement | structural, by compilation: the type of a specification | operational, at devtime: a fresh run, compared; or review alone, once handed over |
| registration | by enumeration: the `specifications` list | none: a caller imports the dao it needs |

generation always has a declaration in front of it. the author's act is a declaration; the minted instance is a generation.

## .declare in code, where the language allows

the declaration above is a typed object in the repo's own language. `sql-dao-generator` takes the same intent as yaml, with a search path in place of a list:

```yml
# codegen.sql.dao.yml — after the sql-dao-generator readme
language: postgres
dialect: 10.7
for:
  objects:
    search:
      - 'src/domain.objects/*.ts'
    exclude:
      - 'TrainLocatedEvent' # tracked in dynamodb, so no sql dao
generates:
  daos:
    to: src/access/daos
```

```sh
npx sql-dao-generator generate
```

every domain object the search finds, less the excluded, gets a dao: its schema, its queries (`upsert`, `findByUnique`, `findByRef`), its types. both are generation; they differ in the declaration that sits in front.

| | a declaration in code (`dynamodb-dao-generator`) | a declaration in a config file (`sql-dao-generator`) |
|---|---|---|
| a suppliable takes | the domain object itself: `domainObject: Sensor` | a path that is searched: `'src/domain.objects/*.ts'` |
| a mistake is caught | by the compiler, as the author types | by the generator, when it runs |
| a case the template lacks | gets its own typed suppliable: `supplementalIndexes`, per object | has no place to go, short of a new key for every object |
| registration | by enumeration: each object is named | by convention: each file the search finds, less an `exclude` list |
| a rename of a domain object | follows the import | must be found in the text |

prefer the declaration in code. it is the more flexible of the two: a suppliable can take a value of any type the language has, each instance can carry its own, and the frame in front of the generator is kept by the type. it is also composition at work: an instance of one frame, a domain object, is supplied whole to the next (`tactic=composition`).

## .why

- **the author does not think about the instance.** which queries a dao has, how each is written, how its table is provisioned: none of it is decided again
- **every instance is the same where it should be.** the constraints are copied by a machine, so no two authors cut them differently
- **the instance is plain code.** a reader opens it and sees what runs; no host sits between the call and the work
- **one frame's output is the next one's input.** `domain-objects → sql-dao-generator → sql-schema-control`: each emits what the next takes as its declaration

## .generation vs declaration

| | by declaration | by generation |
|---|---|---|
| an instance is | data, with no control flow | code, with control flow, that no author wrote |
| the constraints live | in the host, at run time | in the template, copied into each instance |
| enforcement | structural: the type, and the host | operational, at devtime: a fresh run of the generator, compared to what is there |
| the how changes | in the host; every instance gains at once | in the template; every instance gains on the next run |

## .generation vs a template an author copies

a template that an author copies is a starter: the copy is theirs from that moment, and it drifts. a template that a generator runs is where the constraints of the frame live: the copy can be made again, so it can be checked.

## .the failure it prevents

each instance is written by hand from the last one: one dao lacks `findByUnique`, one casts a field the wrong way, one has a table that no file provisions.

## .the test

*could you delete the instance, run the command, and get the same instance back?* yes → a generation. no → an author's edits are in it, and it is now their code.

## .the limit

the emitted code sits in the repo, where a hand can reach it. so every emitted file has one declared owner (`rule.require.declared-owner-of-generated-output`):

- **the generator owns it** — the output is never edited by hand; a fresh run in ci, compared to what is committed, refuses a difference. the frame is kept for every instance
- **the author owns it, after a handover** — the output is theirs to change. both dao generators say so: "the code is in your hands and ready to mod as needed" (read in each readme). the frame gave the first cut; from then on only review keeps it

a generator that declares no owner gets both: some instances edited, some not, and no one can tell which. where the template does not fit a case, give the author a declared way out, or they edit the output and say naught (`rule.forbid.hand-edits-to-generator-owned-output`).

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `rule.require.declared-owner-of-generated-output`, `rule.forbid.hand-edits-to-generator-owned-output` — the rules a reviewer loads for this tactic
- `tactic=declaration` — what sits in front of every generation
- `tactic=convention`, `tactic=adapter`, `tactic=decoration`, `tactic=lifecycle` — the other peers
- `tactic=composition` — one frame's output as the next one's declaration

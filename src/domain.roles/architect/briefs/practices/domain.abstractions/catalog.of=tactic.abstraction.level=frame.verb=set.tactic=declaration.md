# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration

a member of `catalog.of=tactic.abstraction._`. level `frame`: an instance is a declared object.

## .the move

make the frame a typed set of suppliables that an author supplies as an object: what they want, never how to get it. a host takes the instance and does the rest. the author writes no control flow; the constraints live in the host.

```ts
export const ROLE_ARCHITECT: Role = Role.build({
  slug: 'architect',
  readme: { uri: `${__dirname}/readme.md` },
  boot: { uri: `${__dirname}/boot.yml` },
  briefs: { dirs: [{ uri: `${__dirname}/briefs` }] },
  skills: { dirs: [{ uri: `${__dirname}/skills` }], refs: [] },
});
```

the author declared a role. when its briefs boot, how its skills link, and what is refused are decided once, in the host, for every role.

## .the construct

| attribute · mechanism | in a declaration frame |
|---|---|
| constraints | what the host does with every instance: when, in what order, with what checks |
| suppliables | the fields of the declared object, each of a declared type |
| instances | each declared object |
| instantiation | by declaration: the author supplies an object, and writes no control flow |
| enforcement | structural: the type of the object, by compilation; the host, by abstraction |
| registration | by enumeration, or by convention: the host must find the instance to run it |

## .why

- **the instance cannot do the constraints wrong.** it has no code for them. what an author cannot write, an author cannot break
- **the type is the list of suppliables.** a required suppliable left empty fails at compile time; a suppliable the frame lacks cannot be added
- **an instance is data.** it can be read, compared, listed, and checked before it runs
- **the how changes in one place.** the host improves, and every instance gains, with no edit to any of them (`philosophy.declarative-converges-imperative-escalates`, domain.operations)

## .who supplies our declaration frames

| supplier | the instance an author declares | what the host does with it |
|---|---|---|
| rhachet | a role; a hook; a stone's guard; a `boot.yml` | boots, links, runs, guards |
| declastruct | a remote resource, as a declared entity | reads it by its natural key, and converges the remote to it |
| declapract | a repo's practices | checks each file against them, and fixes what differs |
| domain-objects | a domain object: its attributes, `unique`, `nested` | identity, refs, hydration, runtime checks |
| sql-schema-control | a database's resources, as plain sql; its changes, as tracked steps | plans, applies, and reports what differs or was never declared |
| sql-dao-generator, dynamodb-dao-generator | which domain objects get a dao | emits each dao as code in the repo (`tactic=generation`) |

a host may run an instance, or emit code from it. to emit is its own tactic, `tactic=generation`: the dao generators take a declaration and mint the daos.

the form is not ours alone. a react element is one: an author declares a tree of elements with their props, and the host decides when and how to render it.

## .a declaration vs its peers

| | by declaration | by convention | as an adapter |
|---|---|---|---|
| an instance is | an object with its suppliables supplied | code or a name, written in the agreed form | an implementation of a common contract |
| the constraints live | in the host | in each instance, by agreement | in the contract, and in each implementation |
| an instance has control flow | none | yes | yes |
| enforcement | structural: the type, and the host | operational, at devtime: a lint, a hook, a review rule | structural, by compilation: the type |
| registration | by enumeration, or by convention: the host must find it | none, or by convention | by enumeration, or none |

the three combine. declastruct is a declaration frame for the author of a resource, and an adapter frame for each supplier behind it. for the two other peers, see `tactic=generation` (a declaration, emitted as code) and `tactic=lifecycle` (steps declared, their order kept by the frame).

## .the failure it prevents

each author writes the how again, by hand: one boots its briefs in another order, one forgets the guard, one retries where another does not.

## .the test

*could the instance be printed as data, with no loss?* yes → a declaration. *does the author decide when or in what order a suppliable is used?* yes → the constraints leaked into the instance.

## .the limit

a declaration needs a host, and the host is real work: write one only for a pattern with many instances. and a suppliable that takes a callback lets control flow back in; keep such suppliables few, and say what each may do.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `rule.prefer.declastruct` (mechanic) — the declaration frame for remote resources
- `rule.require.declarative-convergence` (domain.operations/convergence) — declare the end, let the operation converge
- `tactic=convention`, `tactic=adapter`, `tactic=decoration`, `tactic=generation`, `tactic=lifecycle` — the peers; a hook and a guard are decorations made by declaration
- `define.abstraction.level=_.example=positive.a-declaration-frame-that-admits-a-step` — sql-schema-control, read against the construct

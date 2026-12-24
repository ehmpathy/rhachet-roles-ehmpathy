# catalog.of=tactic.abstraction.level=frame.verb=set.tactic=convention

a member of `catalog.of=tactic.abstraction._`. level `frame`: it carries a frame by convention, in a name or a place.

## .the move

decide once how every instance of a pattern is named and where it goes, and declare that as a convention. the name then carries the frame: the part of the name that the convention gives says which frame; the part the author supplies is the suppliable. an instance configures naught; it follows the convention.

## .the construct

| attribute · mechanism | in a convention frame |
|---|---|
| constraints | the form every instance takes: a prefix, an order, a suffix, a place |
| suppliables | the part of the name or path the author supplies |
| instances | each name or file written in that form |
| instantiation | by convention: the author writes it fresh, in the agreed form |
| enforcement | operational, at devtime: a lint, a hook, or a review rule. a type alone cannot keep a name |
| registration | none, for a reader; by convention, where a host looks for the form (a test runner, a route) |

## .why

> "There are thousands of such decisions that just need to be made once, and if someone else can do it for you, all the better." — the rails doctrine ✅

> "Not only does the transfer of configuration to convention free us from deliberation, it also provides a lush field to grow deeper abstractions." — the rails doctrine ✅

✅ = read on rubyonrails.org/doctrine, via bhrowser.

- a decision made by convention is not made again per instance
- a reader learns the frame, and the suppliable, from the name alone, with no lookup
- once every instance obeys, the next layer can rely on it: a lint, a search, a generator, a reviewer
- a name that will not fit the convention says the work fits no frame, at the moment it is declared

## .our conventions

| convention | the constraint | the suppliable |
|---|---|---|
| `get` · `set` · `gen` · `del` · `as` · `is` | what each prefix promises | the noun |
| `(input, context)` | data in the first argument, dependencies in the second | the contents of each, for one operation |
| `[verb][...noun]` for operations, `[...noun][status]` for resources | the order of the parts | each part |
| `[Noun][PastVerb]Event`, `$EntityMutatedEvent` | the suffix, and what it claims | the entity |
| `Svc*` · `App*` · `Api*` · `Sdk*` | which side of the auth boundary | the subdomain |
| filename = operation name; one operation per file | where an operation is found | the operation |
| a file sits in the directory of its primary noun | where a noun's files are found | the noun |
| `rule.$directive.$topic` | what a brief's name says of its severity | the topic |
| `i001` · `a001` · `g001` | which kind of constraint an id cites | the entry |

## .a convention also registers

a name or a place can be how a host finds an instance, as well as how a reader knows its frame: `3.plan.guard` is found by its stone's name; a test is found by its suffix. this is the same convention, put to a second use (`define.abstraction.level=frame._`, `.registration decides what can be skipped`). its cost: a misnamed file is not found, and no error says so.

## .the failure it prevents

synonym verbs for one promise (`create`, `add`, `insert`, `book`). a name that tells a reader naught of what a retry does. the same choice argued again in each review.

## .the test

*can a reader name the frame, and the suppliable, from the name or the path alone?* yes → the convention carries it. *does no prefix fit?* → the work does two jobs, or the convention lacks a case. say which.

## .the limit

a convention is declared, and kept only where it is enforced: a lint, a hook, a review rule. one that lives in habit alone drifts. and a convention is a default for the common case: the rare instance that cannot follow it says so, with its reason, and does not bend the convention for the rest.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; its instantiation, enforcement, and registration
- `tactic=adapter`, `tactic=declaration`, `tactic=decoration`, `tactic=generation`, `tactic=lifecycle` — the peers
- `rule.require.input-context-pattern` (mechanic) — the `(input, context)` convention, enforced
- `rule.require.get-set-gen-verbs`, `rule.require.treestruct`, `rule.require.sync-filename-opname` (mechanic) — the verb, order, and filename conventions, enforced
- `rule.require.domain-event-suffix` (mechanic) — the event suffix
- `rule.forbid.mislabeled-contract-namespaces` (domain.contracts/translation) — the namespace prefix
- `rule.forbid.directory.by-secondary-noun` (repo.structure) — the placement convention
- `define.abstraction.level=_.example=negative.a-shared-body-taken-for-a-frame` — `sendDocument` fit no prefix

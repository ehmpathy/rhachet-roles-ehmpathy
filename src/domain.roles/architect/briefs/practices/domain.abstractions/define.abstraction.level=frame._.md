# define.abstraction.level=frame._

a level of `define.abstraction._`. its peer: `define.abstraction.level=shape._`.

## .what

a **frame** = an abstraction of a pattern: what every instance has in common, declared once as constraints, with named suppliables left for each instance to supply. it hides the design decisions already made for every instance.

## .the construct of a frame

a frame has three attributes and three mechanisms. the attributes say what a frame has; the mechanisms say how it works.

| attribute | what it is |
|---|---|
| **constraints** | what the frame gives: the same for every instance, the decisions made once, the rules kept |
| **suppliables** | what the author of an instance must supply. each suppliable has a name, takes a shape of one declared kind (a contract or a construct), and is required or optional |
| **instances** | one per use of the pattern: its suppliables supplied, under the constraints |

| mechanism | what it says | its values |
|---|---|---|
| **instantiation** | how an instance is made | by **convention**: written fresh, in the agreed form · as an **adapter**: an implementation of a common contract, interchangeable with its peers · by **declaration**: a declared object, its suppliables supplied, with no control flow of its own · by **decoration**: a subject with one concern added from outside, by a wrapper, a hook, or a guard · by **generation**: emitted from a template, its suppliables supplied from a declaration · by **lifecycle**: the frame owns the steps and their order, and the author supplies the work of each step |
| **enforcement** | what refuses an instance that breaks the constraints | **structural, by compilation**: the type · **structural, by abstraction**: the host that runs it · **operational, at devtime**: a lint, a hook, a review rule, a fresh run of the generator compared · **none** |
| **registration** | how an instance is found, so that the frame applies to it | by **convention**: the host looks where the name or the place says · by **enumeration**: the host reads a list that names it · **none**: no host looks; the author applies it at each use |

a frame has no kind of its own; its suppliables do. a frame may be instantiated in more than one way at once: a constraint entry is a declaration in a file named by a convention.

### .instantiation: one act, seen from two sides

the frame's author sets the manner: the six values above, one `set` tactic each. the instance's author performs the act: supply every required suppliable, add none, keep the constraints (`tactic=instantiation`, a `use` tactic). one word, one sense: to make an instance of a frame.

### .enforcement is the enforcement of a constraint

a frame's constraints are constraints in the sense of `define.constraint._`, so the rungs of `define.constraint.grain=enforcement` apply as they stand, and so does their order: prefer the earliest. a frame kept by its type beats one kept by a host; one kept by a host beats one kept by review; a frame with no enforcement is a habit.

### .registration decides what can be skipped

| registration | in our tools | how an instance gets missed |
|---|---|---|
| by convention | `3.plan.guard` beside `3.plan.stone` | a misnamed or misplaced file is not found, with no error |
| by enumeration | a role's `onTool` list; `getRoleRegistry` | the author forgets to add it to the list |
| none | a `with*` wrapper | the author forgets at any one use |

the first two can fail once, when the instance is added. the third can fail at every use. a concern that must never be skipped is registered with a host; it is never left to each author's call.

the convention here is the same one `tactic=convention` names, put to a second use: the name carries the frame, and the name is also how the host finds the instance.

### .to use a frame

- **instantiation** — the act above, done as given: the instance arrives with the constraints already decided, and never forks them (`tactic=instantiation`)
- **composition** — a suppliable declares its kind by another frame, so any instance of that frame fits (`tactic=composition`)

## .the frames we own

some of them, as demos; no full list.

| frame | constraints | suppliables | instances | instantiation | enforcement | registration |
|---|---|---|---|---|---|---|
| verb prefixes: `get` · `set` · `gen` · `del` · `as` · `is` | what each prefix promises; a retry converges | one contract per verb: the noun | `getOneSurfer`, `genLessonSpot` | by convention | a review rule | none |
| `(input, context)` | data in the first argument, dependencies in the second | two constructs | every operation's signature | by convention | a review rule | none |
| domain objects: `DomainEntity` · `DomainLiteral` · `DomainEvent` | identity, refs, runtime checks | one construct: the attributes and the keys | `Lesson`, `Surfer` | by declaration | the type; the library | none |
| declastruct | a remote resource is read by a natural key and written by an idempotent set | one construct (the declared entity), three contracts (cast, get, set) | one per declared resource; one per supplier behind it | by declaration (the resource); as an adapter (the supplier) | the type; the host | by enumeration |
| `$EntityMutatedEvent` | one stream per entity; each event is a version; consumers filter | one construct (the event), one contract (publish) | `LessonMutatedEvent` | by convention | a review rule | none |
| contract namespace: `Svc*` · `App*` · `Api*` · `Sdk*` | which side of the auth boundary; where the translation sits | one construct per object that crosses, one contract per cast | `SvcSurfers`, `AppCommon`, `ApiPartner` | by convention | a review rule | none |
| a role | how its briefs boot, its skills link, its hooks run | `slug`, `readme`, `boot`, `briefs`, `skills` (required) · `hooks` (optional): constructs | architect, mechanic, ergonomist | by declaration | the host | by enumeration |
| a route | which stones there are, their order, the gate on each | the yield of each stone | each behavior that walks the route | by lifecycle | the host and its guards | by convention |
| an async task | the statuses, and the moves between them | the task's attributes; what `execute` does; a dao; a queue | each declared task | by lifecycle | the two lifecycle wrappers | none |
| a dao, from a generator | the queries every dao has, and how each is written | the domain object | one dao per domain object | by generation | a fresh run, compared; or review, once handed over | none |
| a `with*` wrapper | the concern: a cache check, a lock, a log trail | the operation to wrap (a contract), and the concern's options | `withSimpleCache(getOneBook, …)` | by decoration | the type: the contract in is the contract out | none |
| a tool hook | the host runs it before or after each tool call its filter names | `command`, `filter`, `timeout`: constructs | each entry in a role's `onTool` list | by decoration, declared | the host | by enumeration |
| a route guard | the host runs it when its stone arrives; an open review stops passage | `artifacts`, `protect`, `reviews`: constructs | each `$stone.guard` | by decoration, declared | the host | by convention |
| `given` · `when` · `then` | how a behavior is declared and proven | three contracts | each test | by convention | a review rule | by convention |

## .a frame yields simpler shapes

once work is known as an instance of a frame, most of its decomposition is given: the frame says which shapes there are, what each is called, and where each goes. the shape left to design is what the instance supplies. with no frame, every instance is decomposed from zero, and two authors cut one pattern along different seams.

## .what a frame is not

| not | why |
|---|---|
| a shape | a shape names one concept; a frame names what many have in common |
| a shared body | a frame shares constraints and suppliables, never code written per case. one operation that every case calls, with a switch per case, is the wrong abstraction (`rule.prefer.wet-over-dry`, mechanic) |
| a translation | a translation casts one shape into another at a boundary. an adapter uses translation inside; the pattern is the common frame and its instances |
| a library | a library may carry a frame (`domain-objects` carries `DomainEntity`); the frame is the pattern, with or without code behind it |
| a habit in one head | a frame is declared: a brief, a type, a lint |

## .the test

*can you name its constraints, its suppliables with the kind each takes, and two instances?* yes → a frame. no suppliables → a shape. one instance → not yet a frame. a flag per instance → not yet the pattern.

## .invariants of the term

- a frame has at least one suppliable; each suppliable takes a shape of one declared kind
- a frame has no kind
- an instance supplies every required suppliable, and adds none
- the constraints do not change when an instance is added
- every frame declares its three mechanisms: its instantiation, its enforcement, its registration

## .etymology and evidence

**frame** over *pattern* (too broad: every regularity is one), *template* (a file to copy: a starter for an instance, never the frame), *framework* (a library that calls your code; a frame may have no code at all), *interface* (collides with typescript, and names only a contract).

**instance** for one use of a frame, **to instantiate** for the act; no short form.

**attributes** and **mechanisms** for the two halves of the construct: what a frame has, and how it works. both are our words: a construct has attributes, and a mechanism is what delivers a behavior. over *parts* for the first half, which named no relation to a construct.

**instantiation**, **enforcement**, **registration** for the three mechanisms: how an instance is made, kept, and found. *instantiation* over *construction*, which sits one suffix from `construct`, a kind of shape. *registration* covers a name the host looks for and a list the host reads.

**constraints** for what the frame decides for every instance: they are constraints in the sense of `define.constraint._`, and the frame's enforcement is theirs. over *fixed parts*, which said only that they do not move.

**suppliables** for what each instance must supply: from *supplier*, our word for whoever stands behind a contract (`rule.prefer.term-supplier`, mechanic). a supplier may be an outside party or one of our own: an adapter is as often written over an internal supplier as over a vendor. over *slots* (a place, with no word on who fills it), *choices*, *exchangeables*.

the test of the pair: *what is already given, and what must the author of an instance supply?*

| precedent | what it names | citation |
|---|---|---|
| minsky's frames | "The 'top levels' of a frame are fixed … The lower levels have many 'slots' that must be filled by specific instances or data." his fixed top levels are our constraints; his slots, our suppliables | minsky 1974, mit ai memo 306, the abstract ✅ |
| frozen spots and hot spots | the fixed architecture of a framework, and the places a user adds their own | pree, as summarized on wikipedia, *software framework* 🟠 |
| convention over configuration | "There are thousands of such decisions that just need to be made once" | the rails doctrine ✅ |
| ports and adapters | "There will typically be multiple adapters for any one port" | cockburn 2005 ✅ |

✅ = the quote read on its page, via bhrowser. 🟠 = read only in a secondary summary; the primary text waits on a fetch.

discovery: each frame in the table above is one this org already uses. each was checked against the test: its constraints, its suppliables, and two instances are named.

## .see also

- `define.abstraction._` — the root
- `define.abstraction.level=shape._` — what an instance supplies
- `catalog.of=tactic.abstraction._` — the frame tactics: six `set` members, one per manner of instantiation; two `use` members
- `philosophy.frame-driven-architecture` — start from the frames; no fit is a signal
- `rule.forbid.unframed-repeat-patterns` — the rule a reviewer cites
- `define.abstraction.level=_.example=positive.one-frame-many-adapters` — an adapter frame, demonstrated
- `define.abstraction.level=_.example=negative.a-shared-body-taken-for-a-frame` — the common mistake

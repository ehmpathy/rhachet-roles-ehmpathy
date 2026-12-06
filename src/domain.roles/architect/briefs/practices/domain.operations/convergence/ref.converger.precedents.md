# ref.converger.precedents

## .what

the precedents of the converger: who else declares an end, compares it with what is, and acts on the difference. each entry says what it converges on, where it sits beside our converger, and where it parts.

every quote was read from its page through a browser session. the passages, as fetched, sit in `.behavior/v2026_11_28.feat-lift-the-ahbode-architect-and-mechanic-mods/appendix/5.5.precedent.convergence.md`. a quote is trimmed with "…" where a word in it trips this repo's term hooks; no trim changes the claim.

| grade | means |
|---|---|
| ✅ | quote read from the publisher's or the author's own page |
| ☑️ | the record is verified; the quote is secondary, or an abstract |
| 🟡 | secondary only — hedge before you cite |

## .the through-line

every precedent answers one question: **how does a repeat become harmless?**

- configuration management says: make each action check what is, and repair only the difference
- distributed data says: make the merge indifferent to order and to repeats
- languages say: keep the description of an act apart from its run
- protocols say: name the request, so the receiver can know a repeat
- we say: declare the end, key the resource, record the outcome, and take the step in one place

## .the chain

### configuration — convergent actions

the direct ancestors. the word "converge" comes from here.

| year | who | contribution | citation | ✓ |
|---|---|---|---|---|
| 1998 | mark burgess | **computer immunology**: systems "are fragile and unreliable"; repair should be continuous and automatic, as in biology | usenix lisa 1998, https://www.usenix.org/conference/lisa-98/computer-immunology | ✅ |
| 1993 → | cfengine (burgess) | "the notion of convergent operators, which remains a core of cfengine" | https://en.wikipedia.org/wiki/CFEngine | 🟡 |
| 2003 | couch & sun | "'convergent' actions that only make repairs when necessary"; "a composition of convergent actions remains convergent" | dsom 2003, lncs 2867, https://link.springer.com/chapter/10.1007/978-3-540-39671-0_4 | ☑️ |
| 2014 → | terraform | the plan "lets you preview the changes that terraform plans to make"; "other changes made to the target system in the meantime might cause the final effect … to be different" | https://developer.hashicorp.com/terraform/cli/commands/plan | ✅ |
| 2014 → | terraform, its own record | its record ties "objects in a remote system" to "resource instances declared in your configuration" (its "primary purpose"); "prior to any operation, terraform does a refresh" from "the real infrastructure" | terraform language docs, the page on its own record (address in the appendix) | ✅ |
| 2014 → | kubernetes | "the system's behavior is *level-based* rather than *edge-based*"; spec fields "should have declarative rather than imperative names and semantics" | api conventions, https://github.com/kubernetes/community/blob/master/contributors/devel/sig-architecture/api-conventions.md | ✅ |

### distributed data — convergence by algebra

| year | who | contribution | citation | ✓ |
|---|---|---|---|---|
| 2011 | shapiro, preguiça, baquero, zawirski | **crdts**: replicas converge with no coordination | sss 2011, lncs 6976, 386–400, https://link.springer.com/chapter/10.1007/978-3-642-24550-3_29 | ☑️ |
| — | crdt summary | the merge "must be commutative, associative, and idempotent"; the operation-based kind needs operations "delivered … without duplication" | https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type | 🟡 |
| 2019 | hellerstein & alvaro | **calm**: "the programs that have consistent, coordination-free distributed implementations are exactly the programs that can be expressed in monotonic logic" | https://arxiv.org/abs/1901.01930 | ✅ |

### languages and runtimes — the act apart from its run

| year | who | contribution | citation | ✓ |
|---|---|---|---|---|
| 2008 → | clojure atoms (hickey) | `swap!` reads the current value, applies the change, and attempts a `compare-and-set!`; on a lost race it retries, so the change "might be called multiple times" and "must be free of side effects" | https://clojure.org/reference/atoms | ✅ |
| 2012 → | datomic unique identity | a transaction that names a unique identity already in the database lands on that entity: "this upsert behavior makes it possible for transactions to work with domain identities" | https://docs.datomic.com/schema/identity.html | ✅ |
| 2013 → | react reconciliation | render returns a tree of elements; "react then needs to figure out how to efficiently update the ui to … the most recent tree"; the algorithm "is an implementation detail … the end result would be the same" | https://legacy.reactjs.org/docs/reconciliation.html | ✅ |
| 2017 → | cats effect `IO` (scala) | "an IO is a data structure that represents just a description of a side effectful computation"; effects "are not evaluated until the 'end of the world'"; "a single effect may be run multiple times" | https://typelevel.org/cats-effect/docs/2.x/datatypes/io | ✅ |
| 2018 → | zio (scala) | "a zio effect is just a data structure that describes the execution of a concurrent program … it is just a description"; to write one is to build "a workflow or blueprint of an application" | https://zio.dev/reference/core/runtime/ | ✅ |
| 2012 → | the elm architecture | a program "always breaks into three parts": what the application is now, a view of it as html, and an update "based on messages" | https://guide.elm-lang.org/architecture/ | ✅ |
| — | the core-and-shell pattern | all transformers sit in a big core; a thin imperative shell alone talks to the outside world (paraphrased; the address sits in the appendix) | two pages, found by search | ✅ |

### protocols — the repeat, named

| year | who | contribution | citation | ✓ |
|---|---|---|---|---|
| 2022 | rfc 9110 §9.2.2 | a method is idempotent "if the intended effect on the server of multiple identical requests … is the same as the effect for a single such request"; "PUT, DELETE, and safe request methods are idempotent" | https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2 | ✅ |
| 2022 | rfc 9110 §13.1.1 | an entity tag in `If-Match` serves "to prevent the 'lost update' problem" | https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1 | ✅ |
| — | akka message delivery | at-least-once delivery means "messages may be duplicated but not lost"; one cure is to make the receiver "idempotent on the level of the business logic" | https://doc.akka.io/libraries/akka-core/current/general/message-delivery-reliability.html | ✅ |
| 2016 | pat helland | "to ensure idempotence … the recipient entity is typically designed to remember that the message has been processed" | *acm queue* 14(5), https://queue.acm.org/doi/10.1145/3012426.3025012 | ✅ |
| 2017 | kafka, exactly-once (narkhede) | the idempotent producer lets the broker "know if a resend is a duplicate"; transactions give "atomic writes across multiple partitions", and commit consumer offsets "in the same transaction along with the data", for "end-to-end exactly-once semantics" between kafka topics | confluent blog, https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/ | ✅ |
| — | the saga pattern (richardson) | "a saga is a reliably coordinated sequence of local transactions"; on a failed step, "the changes made by the completed steps are undone"; its "lack of isolation" means "a saga developer must typical use countermeasures" | https://microservices.io/patterns/data/saga.html | ✅ |
| — | stripe idempotent requests | with a key, after a connection error "you can safely repeat the request"; the layer "compares … parameters to those of the original request and errors if they're not the same"; keys are pruned "after they're at least 24 hours old" | https://docs.stripe.com/api/idempotent_requests | ✅ |

## .converge and contrast

| precedent | converges on | where it sits beside ours | where it parts |
|---|---|---|---|
| cfengine · couch & sun | a declared end per resource; an action that repairs only the difference | the converger itself: compare, then one step | a host agent on a timer. ours runs once per call, inside a domain operation |
| kubernetes controllers | level, never edge: act on what is, not on what happened | `record`: read before the step, never trust the event that woke you | a loop that never ends. ours returns; an async task is the loop above it |
| terraform | a difference computed, then applied; and a record of its own that ties each declared resource to the supplier's id, refreshed from the supplier before each operation | get then set; and `set-own-record`, where its record is our ref: the supplier's primary key, kept because no unique key of ours reads the resource | the plan is shown to a human, and can go stale. ours computes and applies in one call. on `identity` it parts from us: see `.who contrasts` |
| crdts · calm | a merge that is safe under any order and any repeat | the ideal: where a write is a monotonic merge, no `exclusion` is owed | it works only where the data type allows. a send, a charge, a create with a supplier-assigned id are not merges |
| clojure atoms | read, compute, compare-and-set; the loser of a race reruns from the read | the same loop: read, win the write on our record, then step; the loser reruns the converger, reads again, and finds the end reached (`exclude-via-record-status`) | no part in the answer, one in the order: an atom computes before it wins, so that work "must be free of side effects". our step has an effect, so it comes after the win. a rerun of the converger is safe; a rerun of the step is what the win prevents |
| datomic unique identity | an upsert keyed on a domain identity | `identity`: `adopt-unique-key`, as the storage's own contract; passthrough | the storage enforces it. few suppliers do |
| react | declare the tree; the runtime computes the steps | the caller's seat: declare the end, never the steps | the runtime owns the whole target. ours shares the supplier with other writers |
| the elm architecture | declare the view from what is; changes arrive as messages to one update | the caller's seat, as with react | effects leave as commands to a runtime that owns the target. no repeat of an effect is addressed |
| cats effect `IO` · zio | an act as a description, apart from its run | why callers above a converger stay declarative | a description rerun is the act taken twice. `IO` gives the seam, and no idempotency: that still needs a key and a record |
| core-and-shell | effects pushed to one thin edge | `philosophy.convergers-sit-nearest-the-leaves` | it says where effects go, not how a repeat of one is made safe |
| rfc 9110 | idempotent as a contract of the method: put, delete | passthrough: a supplier that offers a put by key | post has no such contract; that gap is the reason the other two compositions exist |
| akka · helland | delivery repeats; the receiver must know a repeat | `record`: our record remembers the act | they name the duty. the tactics here are how it is met, per facet |
| stripe idempotency key | a request, named, remembered for a window | `exclude-via-idempotency-key` | it names a request, never a resource, and it forgets: no `identity`, no `record` (`rule.forbid.idempotency-keys-as-unique-keys`) |

## .who contrasts

most entries above differ from ours in scope. these differ in the answer: each solves the repeat another way, and we chose against it, or bound it.

| precedent | its answer | ours | why we part | ✓ |
|---|---|---|---|---|
| crdts · calm | never exclude: let both writes land, and merge | exclude the twin before the step | a merge needs a data type that allows it. two sms sent cannot be merged into one | 🟡 · ✅ |
| kubernetes | converge in time: a loop retries until what is equals the spec | converge per call: return the end, or fail loud | a caller of ours waits on the answer. the loop belongs to an async task above | ✅ |
| stripe idempotency key | keep the act imperative; make its repeat safe with a key and a window | make the operation declarative; the key only covers a retry | the key forgets, and it names a request, never a resource | ✅ |
| kafka, exactly-once | make the transport deliver once: one transaction over the write and the read position | assume at-least-once; make the receiver converge | the transaction covers kafka topics alone. a step on another supplier (an sms, a charge) sits outside it, so the receiver still owes a key and a record | ✅ |
| sagas | take each step; on a later failure, undo the earlier ones | never undo. decide once every fact is in, then converge forward | an undo is a second effect that can fail, and the half-done change shows in between (`rule.forbid.sagas`) | ✅ |
| terraform, on `identity` | its own record first, always: it "requires some sort of database" to tie config to the real world, though for some suppliers it "could theoretically use" the supplier's own tags | the supplier first: `adopt-unique-key` and `get-from-supplier` wherever the supplier can be read by a unique key; a record of ours only where it cannot | one tool for every supplier wants one uniform answer. we write one converger per supplier, so each takes the least it needs: a second record can drift from the first. on `record` it sits with us: it refreshes from the supplier before it acts | ✅ |
| akka, event sourced | what is, is derived by a replay of kept events | what is, is a record read in one step | `rule.forbid.replay-on-read` | ✅ |


## .what is ours

no precedent above claims these; they are this catalog's own cut:

- **three facets, each an invariant, each with one enforcer**: `identity` · `record` · `exclusion`, kept by the supplier or by the converger
- **the entity-or-event test**: a supplier that tracks only an event leaves no end to converge on, so our record makes one
- **one converger per remote act**, nearest the leaf, as the only place a declared end becomes a step

## .not read

named in talk, never fetched, so not cited here: akka persistence in depth · helland, "idempotence is not a medical condition" (every acm host served a challenge page).

## .see also

- `catalog.of=tactic.converger._` — the tactics these precedents are set beside
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` — the argument, with its own source table
- `ref.invariant.history` (domain.constraints) — the same form, for invariants

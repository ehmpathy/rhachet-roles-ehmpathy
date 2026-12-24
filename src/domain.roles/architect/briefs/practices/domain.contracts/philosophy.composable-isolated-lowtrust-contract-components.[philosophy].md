# philosophy.composable-isolated-lowtrust-contract-components

> a component is defined by what it keeps inside.
> its contract is the smallest door through which the world may reach it.
> every other door is a wall.

## .what

every unit we build — a function, a file, a subdomain directory, a service, a repo — is a
**composable, isolated, low-trust contract component**:

| word | means | the failure it prevents |
|---|---|---|
| **isolated** | it keeps its own facts, mechanics, and decisions inside; no peer reads or writes them | a peer that depends on your insides, so you can never change them alone |
| **contract** | the one declared surface through which others reach it; all else is invisible from outside | a surface that grows by accident, one convenience at a time |
| **low-trust** | it trusts no caller beyond what the contract checks, and asks no peer for more than the contract offers | a component that works only when its neighbors behave as it hopes |
| **composable** | because its contract is small, generic, and stable, it slots into flows nobody has imagined yet | a component built for one caller, useless to the next |

the four are one idea seen from four sides. isolation makes low trust possible: a component with
no shared insides has no secret channel to rely on. low trust makes the contract honest: if the
contract is all a caller may assume, the contract must say all that matters. a small, honest
contract makes composition free: a hundred consumers can stand on one named answer; one consumer can
stand on a list shaped to its own algorithm.

the root law, from which the rest follows:

> **maximum hermetization. minimum contract surface.**
> a concept leaves its component only when its exposure is provably unavoidable.

## .the secret

the oldest and best rule of decomposition in our craft: split a system along its **secrets**, not
along its steps. each component owns a decision likely to change — a data layout, a vendor, an
algorithm, a policy — and keeps it inside, so that when it changes, only that component changes.

a step-wise split ("first fetch, then compute, then store") puts one decision in many places. a
secret-wise split puts each decision in exactly one. the measure of a decomposition is not how
neat the boxes look, but how many boxes a single change must open. the target is one.

so "what does this component do?" is the second question. the first is: **what does it keep,
that no one else may know?**

- svc-lessons keeps: how a lesson is priced, how classes are grouped, which surfers sit in which
  cohort, how the vendor feed is read and repaired, how demand is forecast
- svc-payments keeps: what a surfer bought, the credit ledger, the leases it granted, the payment terms
- svc-rentals keeps: the rentals, and the official price stamped on each rental

none of those secrets is the business of any other component. each offers the rest of the org a
handful of answers, and no more.

## .the surface law

every concept a component exposes is an **edge** to every component that learns it. an edge is a
dependency. a dependency is a coordination cost, paid each time either side wants to change, for
as long as the edge stands.

| grain | the edge costs |
|---|---|
| a function's parameters | every call site, at the next refactor |
| a file's exports | every importer in the repo |
| a subdomain's operations, reached from a peer subdomain | a cross-cut change inside one repo |
| a service's endpoint | a backcompat contract: versions, migrations, coordinated deploys, across teams and repos, until the last caller is gone |

the cost grows with each grain. a cross-repo contract is the dearest artifact we make, because we
can never take it back alone. so the law tightens with the grain: intra-repo, keep it in;
inter-repo, **especially** keep it in.

the asymmetry decides the default. a contract opened today costs a few lines and feels free. a
contract closed later costs a migration across every consumer it gathered meanwhile. a contract
never opened costs naught, ever. so the default is **closed**, and the burden of proof sits on
whoever opens it.

## .the proof

an exposure is justified only by a written proof:

> "without exactly this, the consumer cannot ___, and no smaller fact would do."

both halves must be met.

1. **a fundamental requirement** — the consumer must do this for the business, and cannot do it
   without input from this component. not "it would be handy", not "it saves a hop", not "it is
   already there", not "it is about the surfer, so the surfer service should share it"
2. **no smaller fact** — the exposed shape is the least that serves. the owner's conclusion, as a
   named status, where a list or the rule's inputs were offered; one value where a record was
   offered. never a boolean, and only where the producer owns the rule
   (`rule.forbid.derived-views-across-durable-boundaries`, `.scope`)

a proof that cannot be written is a proof that the concept stays in.

## .the two directions of a leak

a leak is any concept that crosses a boundary without proof. there are two directions, and the
second one hides. the `svc-*` cases in this brief are worked examples; the names are illustrative.

| direction | what crosses | the measured case |
|---|---|---|
| **out** — the producer's insides leak to the consumer | the producer's mechanics, shaped into the contract | svc-wavereports offers `getAllBuoyGapHours` so svc-lessons can decide whether a swell height is final. the consumer now has to understand the buoy feed |
| **in** — the consumer's insides leak into the producer | the consumer's algorithm, implemented by the producer on its behalf | svc-surfers is to expose `getAllCohortMembers({ in: { service }, except: { surfer } })` — the cohort planner's own selection logic, written in the surfer service, for one caller |

the second direction is subtle because it looks like service: "we'll compute it for you". but a
contract shaped by one consumer's algorithm is that consumer's insides, moved into a component
that does not own them. now the producer must change whenever the consumer's algorithm changes,
and the consumer cannot change its algorithm alone. two components, one secret, split across a
wire.

the tell: **a contract whose parameters only make sense to one caller.** `except: { surfer }` means
naught to anyone but the cohort planner.

## .the three ways across

a fact can cross a boundary in three ways. each has one honest form.

| way | the honest form | the forbidden forms |
|---|---|---|
| **read** | ask the source of truth, when you need the fact, for the smallest answer | read a peer's tables; keep a copy "for speed"; ask for a record when a value would do |
| **write** | ask the owner to act, through an endpoint that exposes its domain operation; the owner's policy decides, and may refuse (`rule.forbid.command-messages`) | write into a peer's store; push your output into its database on a schedule |
| **copy** | intra-org, only the read-only copy of the fields a peer acts on, fed by the owner's facts and never decided from (`rule.require.one-writer-per-resource`); any other copy is a second home with no owner | a mirror, a cache, a daily sync, an "estimate table" fed by another service |

a design can meet all three:

- the official price on a rental: svc-rentals **reads** svc-lessons when the rental opens, then
  stamps it. ask the source of truth for the facts when you need them
- a design had svc-lessons **write** a daily `RentalPriceEstimate` table into svc-rentals:
  svc-lessons' output in svc-rentals' database, a write into a peer and a copy at once
- a design had svc-lessons keep a **copy** of svc-payments' lease, "a local mirror", while the
  owner was one call away

an extra-org fact (a vendor's report, a bank's webhook) is the one place a copy is honest: we do
not control the source, so we buffer it at our edge. that buffer is owned by the component that
faces the vendor, and it never leaves that component.

## .low trust

low trust is not suspicion. it is the discipline of a component that relies only on what it was
promised.

- **trust the contract, not the peer.** a component assumes naught about a peer's insides: not its
  tables, not its time to respond, not its retry policy. if it needs a guarantee, the guarantee is
  in the contract or it does not exist
- **check at the door.** every input is validated where it enters. a component never assumes its
  callers are well-behaved, because tomorrow's caller has not been written yet
- **fail loud at the edge.** a failed read of a peer throws and alarms. a component never papers
  over a peer's outage with a stale copy; intra-org, we fix the peer
- **converge on retry.** every operation is idempotent, so a caller that knows only the contract
  can retry safely. idempotency is low trust applied to time: we do not trust a call to happen
  exactly once

the reward: a low-trust component works the same in every composition. it never depends on the
luck of its neighbors.

## .composable

composition is the payoff. the garden grows by recombination of pieces that already exist
(`philosophy.domain-as-a-garden`). a piece can be recombined only if its contract makes no
assumption about who stands on the other side.

| contract | composes into |
|---|---|
| `getOneLessonCredit({ surfer, intendedFor })` — the credit the surfer set aside | the stop, the cohort's membership, the launch, a dashboard, a future product nobody has named |
| `getAllCohortMembers({ in: { service }, except: { surfer } })` | the cohort planner. once |

a small, generic, stable contract is a brick. a large, consumer-shaped contract is a custom part:
it fits one machine, and it blocks every redesign of that machine.

so minimum surface does not trade against reuse. **minimum surface is what makes reuse possible.**

## .the membrane

life solved this problem first. a cell lives because its membrane admits only what it must: a
few channels, each specific, each regulated. a cell with no membrane is not a more open cell; it
is a dead one, its insides dissolved into its surroundings.

symbiogenesis — two organisms that merge into a more complex one — works because each keeps its
membrane. the mitochondrion inside our cells still has its own. composition did not dissolve the
boundary; it depended on it.

our components are the same. the boundary is not an obstacle to collaboration. it is the
precondition for it.

## .the grains — the law is fractal

the same law applies at every scale, and a habit learned at one grain transfers to all the others.

| grain | the component | the contract | a leak looks like |
|---|---|---|---|
| a function | its body | its input and output types | a parameter that exposes how it computes |
| a file | its private operations | its one export | an operation exported "in case" |
| a subdomain | `domain.operations/$subdomain/$subdomain/...` | the few operations peer subdomains may call | a peer subdomain that imports a transformer from deep inside another |
| a service | its database and its mechanics | its endpoints | an endpoint shaped for one caller, or a field that names a mechanism |
| the org | each product | the facts it promises other products | a product that reads another product's tables |

## .the common chain

one design review, every correction the same root. each was a concept that crossed a boundary
without proof:

| the move | the correction | what crossed |
|---|---|---|
| svc-lessons keeps a local mirror of svc-payments' lease | an intra-org incident is fixed at the source, never worked around | a copy of a peer's fact |
| a cached read as an outage fallback | the same buffer, smaller; fix the owner | the same copy, smaller |
| svc-rentals keeps the price model and a per-surfer estimate table that svc-lessons writes daily | the price owner is the source of truth for prices | a write into a peer, and a copy |
| svc-lessons sets each rental's price in svc-rentals, to avoid a dep cycle | ask the source of truth for the facts when you need them | a write into a peer |
| cohort membership gets a writer in svc-surfers | the secret belongs to svc-lessons | a secret moved out of its owner |
| svc-surfers exposes `getOneService` and `getAllCohortMembers` | the surfer service declares one fact, no more | the consumer's algorithm, moved into the producer |
| the "fix": `isEnrolled({ surfer })` from svc-surfers | the commitment already answers: did the surfer buy credit and set a portion aside for lessons? | a flag that proxies a commitment the lease read already answers |
| `getAllBuoyGapHours` offered to the invoice service | (caught in review) | the producer's mechanics, moved out |

eight corrections, one principle. each guess was locally reasonable: save a hop, avoid a cycle,
share "the surfer's fact". each traded a permanent dependency for a momentary convenience.

## .what this is not

- **not "no contracts".** components must collaborate. each contract must be proven and minimal,
  never absent
- **not "every consumer re-derives it".** if a consumer would have to rebuild the producer's logic
  from raw parts, the producer exposes the *answer* — one domain fact — rather than the parts.
  minimum surface means the smallest answer, not the rawest data
- **not "never ask the source".** to ask the source of truth at the moment of need is the honest
  read. the forbidden moves are to keep what you asked for, or to ask for more than you need
- **not ownership by subject.** "it is about the surfer" does not make a fact the surfer service's to
  share. ownership follows the commitment (`rule.require.model-facts-as-commitments`); exposure
  follows the proof

## .the test

before any concept crosses a boundary, three questions:

1. **what does this component keep?** name its secrets. if this concept is one of them, it stays
2. **what can the consumer not do without it?** write the proof. no proof, no exposure
3. **what is the smallest fact that serves?** expose that, in the consumer's domain words, never
   the producer's mechanics and never the consumer's algorithm

and one question for every contract already open: **if we cut it today, what would break?** if
the answer is "naught a business requirement needs", cut it.

## .see also

- `rule.forbid.unproven-contract-surface` — the proof, as a formula
- `rule.require.hermetic-subdomains` — every exposure carries its proof
- `rule.forbid.consumer-shaped-contracts` — the in-leak
- `rule.forbid.writes-into-a-peer-domain` — the forbidden write
- `rule.always.ask-whether-before-who` — ask whether a fact should cross before who owns it
- `howto.audit-a-contract-surface` — the procedure
- `catalog.of=example.contract-surface._.md` — the examples, negative and positive, case by case
- `rule.forbid.internal-mechanics-in-cross-service-contracts` — the out-leak, in depth
- `rule.require.model-facts-as-commitments` — who owns a fact
- `catalog.of=contract-boundary.kind=control` — intra-org: cure at the source; extra-org: buffer at the edge
- `philosophy.domain-as-a-garden` (architect) — decomposed, reusable, idempotent, low-trust contract components; the garden this philosophy keeps alive
- `rule.require.decision-decomposition` (domain.abstractions) — the secret, in one home per decision likely to change

# catalog.of=concept-cluster

`cluster` — read when: concepts. most briefs do not boot; all are yours. index: `briefs/practices/.readme.md`

- `domain.contracts` — a fact, field, or call crosses to a second component: contracts insulate complexity (simplicity, evolvability, pit of success)
  - `boundary` — which line it crosses: release (a severity: same release, our service, our app, another party; apart in place, or in time for persistence; durable = any reader beyond the writer's context), control (intra-org: cure at the source; extra-org: buffer), auth (paid once at a gateway: inputs verified, facts filtered)
  - `translation` — whose terms it arrives in: `Svc*` · `App*` · `Api*` (outbound) · `Sdk*` (inbound), one owner per object, entities reffed but distinct, no cast between them
  - `isolation` — should it cross at all: proof per surface, commitments only, hermetic subdomains, surface audit
  - `structure` — the form of what crosses: root facts, enums over flags, no derived views, no internal mechanics, no consumer shape
  - `guarantee` — what it promises, and for how long: seven parts (audience, promise, limits, refusals, exclusions, duration, proof); backcompat is the duration, owed past a release boundary for consumers and records alike; no break past it, no ceremony within it
- `domain.objects/shape` — choose an object's fields: stated in the deal, no reader or mechanism shape, fungibility, versioned entity
- `domain.objects/owner` — which domain writes or reads a fact: one writer, deriver vs officiator, no mirrors, read the owner
  - `layer` — app → gateway → svc: intent, auth + orchestration, control
- `domain.operations` — decompose or compose: grains, decomposition rules, graph lint
  - `convergence` — reach an end, safe to rerun: converger, tactics (identity, record, exclusion), idempotency key vs unique key, precedents
- `domain.constraints` — correctness rests on a rule: invariant, assumption, guarantee, enforcement ladder
- `domain.abstractions` — draw a contract or construct: depth, leaks, illegal values, tactic catalog; or a frame (constraints, suppliables, instances): adapter, convention, declaration, decoration, generation, lifecycle; declare at two instances, build at three
- `domain.transactions` — a change must land whole: pattern catalog
- `domain.events` — facts move between owners: pattern catalog
- `domain.privacy` — pii in reach: quarantine
- `domain.taxonomy` — before the first design choice: optimize, transact, analyze
- `domain.discovery` — name or classify: discovery moves, dimensional decomposition
- `domain.language` — propose or apply a term or name: chosen and banned terms, names by kind
- `repo.structure` — lay out directories: primary noun, common ancestor
- `lang.prose` — write a brief or plan: wick-dense

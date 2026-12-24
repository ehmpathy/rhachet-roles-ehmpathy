# todo: review each lifted set against the extant briefs

each set in pr #1556 owes one converge-vs-contrast review: per lifted brief, the extant brief that covers the same ground, and a verdict (keep · merge into extant · rewrite · drop).

each set owes two more reviews in the same pass, not after it:

- **overfit** — per brief: does its claim rest on one case while its name speaks in general? are its steps a playbook for one scenario? does a table or definition list only the cases at hand? does it answer the question of its directory? is a number or a field of one case written as the rule?
- **coherence** — across the set: one word per concept, one concept per word, one home per claim, citations in both directions, marks and formats of the house (`👍` `👎`, `.example=`)

set 1 was marked settled before either was run. both are under way for it.

status: `queued` → `in review` → `reviewed` (findings on record, awaits rule from the commander) → `settled` (verdicts applied).

| # | set | size | status | findings |
|---|---|---|---|---|
| 1 | `architect/domain.contracts` | 17 briefs + 9 demos | in review: overfit and coherence | `review.lifted-vs-extant.1.domain.contracts.md`: no contrast stood after a full read; the eight house-form breaks are settled or moved to set 2. one best guess awaits the commander: an event-fed copy reads the payload (F60) |
| 1a | `architect/domain.contracts/translation` (a subset of set 1, reviewed again on its own) | 13 briefs | settled | five contrasts reported; none was one. each was a concept or a nuance not yet written: sdk inbound vs api outbound (S22), entities reffed but distinct (S23), the output of a handler decides its read (S25), proof by release boundary (S26). a cast between entities is a blocker, and the app's client is `svcGateway` (S31) |
| 1b | `architect/domain.contracts/boundary` | 6 briefs | settled | new, not lifted: the release boundary and its severities (S27), found via 1a |
| 1c | the three lifted `define.invariant.*` briefs | 3 | settled | retired into the rules that own their claims (S29) |
| 2 | `architect/domain.objects/owner` | 10 briefs + 2 demos | queued | |
| 3 | `architect/domain.objects/shape` | 9 briefs + 1 demo | queued | |
| 4 | `architect/domain.language/names` | 21 briefs | queued | |
| 5 | `architect/domain.language/terms` | 19 briefs | queued | |
| 6 | `architect/domain.discovery` | 6 lifted | queued | |
| 7 | `architect/domain.constraints` · `domain.operations` (other) · `repo.structure` | 3 + 5 + 4 | queued | |
| 8 | `mechanic/work.flow` | 8 rules + 4 demos | queued | |
| 9 | skills: `domain.operations.lint`, 6 mechanic skills | 7 | queued | tests green; contracts not reviewed |
| 10 | `architect` layer ownership (app · gateway · svc), from task ehmpathy/rhachet-roles-ehmpathy#1771 | 1 define + 8 rules | queued | pull-in under way; lead: overlaps `domain.objects/owner` (set 2) and `rule.forbid.command-messages`; its occurredAt/observedAt split vs `rule.forbid.ambiguous-time-points` |
| 11 | new in this pull, not lifted: `domain.contracts` insulate philosophy (3 purposes, 6 lessons), 2 gap rules, 7 forbid twins at say | 19 | queued | check each against `rule.forbid.unruled-concepts` |
| — | `architect/domain.operations/convergence` | 40 files | settled | new, not lifted |
| — | `mechanic/lang.terms` (bans, converge pairs) | 9 files | settled | new, not lifted |
| — | `architect/domain.abstractions`, the frame level | 1 define + 1 philosophy + 8 tactics + 22 rules + 7 examples | settled | new, not lifted; declare a frame at two instances, build machinery at three |

## leads, from names alone (unverified until its set is reviewed)

- set 2: `rule.require.read-the-owner-at-decision-time` vs `rule.forbid.thin-notifications` (not a contrast, per S25: a handler that produces an event uses the payload; one that updates an entity reads the owner. left to check: that the owner rule says so in its own words, and that an event-fed read copy is covered) · `one-writer-per-fact` vs `one-writer-per-resource` · `writes-into-a-peer-domain` vs `rule.forbid.command-messages`
- set 3: `versioned-entity-over-change-event` vs `philosophy.entities-are-materialized-from-events`
- set 5: vs `rule.require.ubiqlang`, `symmetric-term-pairs`, the discovery-for-term-proposals rules
- set 7: `subdomains-clustered-by-primary-noun` vs `directory.by-primary-noun`, `directory.subdomain-clusters`
- set 8: `cure-the-premise-not-the-instance` vs `rule.require.solve-at-cause`
- convergence (settled, reopened on one term): `define.converger.vs=adapter` defines the adapter as the operation that turns one side's form into another's, and lists the `as*` casts as adapters. that is translation. the adapter is the pattern: one common frame, many interchangeable instances (`catalog.of=tactic.abstraction.level=frame.verb=set.tactic=adapter`); translation is used inside it

## owed across every set

- `.demo=$slug` files → `.example=positive.$slug` or `.example=negative.$slug` (about 16 files)
- banned terms in two filenames: `rule.forbid.state-stamps-that-restate-events` · `rule.require.model-facts-as-commitments`

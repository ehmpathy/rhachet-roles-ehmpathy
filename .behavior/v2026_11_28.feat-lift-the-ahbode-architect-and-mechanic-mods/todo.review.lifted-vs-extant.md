# todo: review each lifted set against the extant briefs

each set in pr #1556 owes one converge-vs-contrast review: per lifted brief, the extant brief that covers the same ground, and a verdict (keep · merge into extant · rewrite · drop).

status: `queued` → `in review` → `reviewed` (findings on record, awaits rule from the commander) → `settled` (verdicts applied).

| # | set | size | status | findings |
|---|---|---|---|---|
| 1 | `architect/domain.contracts` | 17 briefs + 9 demos | reviewed | `review.lifted-vs-extant.1.domain.contracts.md` |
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

## leads, from names alone (unverified until its set is reviewed)

- set 2: `rule.require.read-the-owner-at-decision-time` vs `rule.forbid.thin-notifications` (a possible contradiction) · `one-writer-per-fact` vs `one-writer-per-resource` · `writes-into-a-peer-domain` vs `rule.forbid.command-messages`
- set 3: `versioned-entity-over-change-event` vs `philosophy.entities-are-materialized-from-events`
- set 5: vs `rule.require.ubiqlang`, `symmetric-term-pairs`, the discovery-for-term-proposals rules
- set 7: `subdomains-clustered-by-primary-noun` vs `directory.by-primary-noun`, `directory.subdomain-clusters`
- set 8: `cure-the-premise-not-the-instance` vs `rule.require.solve-at-cause`

## owed across every set

- `.demo=$slug` files → `.example=positive.$slug` or `.example=negative.$slug` (about 16 files)
- banned terms in two filenames: `rule.forbid.state-stamps-that-restate-events` · `rule.require.model-facts-as-commitments`

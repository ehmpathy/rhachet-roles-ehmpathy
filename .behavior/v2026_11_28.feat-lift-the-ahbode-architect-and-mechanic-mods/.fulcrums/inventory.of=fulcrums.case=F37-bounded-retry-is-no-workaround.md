# F37 · bounded retry and requeue are no workaround for an intra-org outage

## .the fork

lifted `workarounds-for-intra-org-outages` and `define.control-boundary` read as a ban on retry for a peer service. house `retry-with-backoff` makes an unretried call across a contract a blocker; `async-tasks` requeues on a peer's absent fact.

- (a) the ban covers stale, cached, fallback, and bypass decisions; bounded retry and requeue are allowed
- (b) forbid intra-org retry; scope `retry-with-backoff` to vendors

## .taken: (a)

## .rework: clean

## .confidence: 87%

## .where

`domain.objects/owner/rule.forbid.workarounds-for-intra-org-outages.md`, `domain.contracts/define.control-boundary.md`

## .verdict

best-guess.

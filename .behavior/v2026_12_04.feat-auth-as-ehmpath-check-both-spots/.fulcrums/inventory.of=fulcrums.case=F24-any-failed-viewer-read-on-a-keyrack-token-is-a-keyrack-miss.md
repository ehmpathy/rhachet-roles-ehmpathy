# F24 — any failed viewer read on a keyrack token is a keyrack miss

- **fork**: a keyrack token is now checked with one graphql viewer read before it pays. which failures count as a keyrack miss?
  - (a) only an auth refusal (HTTP 401 / bad credentials); any other fault stops the walk
  - (b) any failed read, as the ambient spot's bar 3 already treats its own viewer read
- **taken**: (b)
  - the order is that a stale robot token must never stop the default walk; (b) keeps that true for every way a token goes bad (401, a revoked app install, a scope github no longer honors)
  - one rule for both spots: the ambient spot already fails closed on any viewer fault
  - a network fault then shows as the keyrack miss line, and the ambient spot and as-human meet the same network; the caller still sees github's own words
- **rework**: clean; the check sits in `get_github_token_refusal`
- **confidence**: 80%
- **where**: `keyrack.operations.sh` (`get_github_token_refusal`, `fetch_github_token_by_auth`)
- **verdict**: ruled (b) by the driver, on the evidence, as the director delegated
  - consistency: the ambient spot's bar 3 already counts any failed viewer read as a miss; one rule for both spots
  - coverage: (a) would let a non-401 failure of a bad token (a revoked app install, a lost scope) stop the default walk, which the order forbids
  - cost: a network fault costs naught extra under (b); the next spot meets the same network, and the miss line still carries github's own words
  - proof: `keyrack.operations.walk.integration.test.ts` [case4][t9]–[t11] and `git.commit.push.integration.test.ts` [case55]; red with the check off, green with it on

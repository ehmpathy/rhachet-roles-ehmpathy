# F9 — does the clone's own account, `ehm-seaturtle`, count as an ehmpath robot login?

- **the fork**: (a) the seaturtle bots alone, by the extant `is_one_seaturtle_identity_name`: `seaturtle[bot]` and `ehm-a-seaturtle[bot]` · (b) those plus an explicit list of ehmpath robot user logins, `ehm-seaturtle` first
- **first best guess**: (a), at 55%
- **verdict**: **overruled to (b)** by the wisher (seed S3). `ehm-seaturtle` is an ehmpath robot identity: a pr in ehmpathy/rhachet (#917) opened under it as the bot. a human login never counts
- **the shape**: one roster list in `keyrack.operations.sh`, `EHMPATH_ROBOT_USER_LOGINS=(ehm-seaturtle)`, beside the seaturtle identities; one predicate, `is_ehmpath_robot_login`, true for a seaturtle bot name or a login on that list. the clone's absence from `is_one_seaturtle_identity_name` stays as it is, since that predicate guards the commit author and the sponsor gate
- **follow-on, best guess (85%)**: the same predicate gates both the ambient spot and the pr open (F3's bound reads "an ehmpath robot login" in place of "a seaturtle bot"). the wisher's evidence is a pr opened under `ehm-seaturtle`, and the keyrack token already opens prs under that login today. rework: clean — a stricter bot-only check at the pr open would be one more predicate in push
- **where**: `keyrack.operations.sh`, `fetch_github_token_ambient`

# F11 — the token reads keep the `fetch_` prefix

- **fork**: `fetch_github_token_ambient` and `fetch_github_token_by_auth` join an extant family (`fetch_github_token`). does the verb rule force `get_one_*`?
  - (a) rename the two new reads, and the old one, to `get_one_github_token*`
  - (b) keep `fetch_` for all three: the family is one verb, named for what it does, a remote read through keyrack or gh
- **taken**: (b). the verb rule (`rule.require.get-set-gen-verbs`) governs domain operations and dao methods in typescript. these are bash leaf reads in a skill's operations file, where `fetch_` is the family's own convention: `fetch_github_token`, `fetch_robot_token`, `fetch_pr_token`, and others, all named alike. a rename of two while the third stays splits the family; a rename of all of them touches callers in three skills and every test that cites the name, which is a sweep with no behavior gain
- **rework**: clean — a rename, no ripple of contract. the cost is the number of call sites, not the risk
- **confidence**: 65% — the rule text names `fetch` among its banned synonyms, and a reader may rule that bash skills are in its scope
- **where**: `skills/git.commit/keyrack.operations.sh` (`fetch_github_token_ambient`, `fetch_github_token_by_auth`)
- **verdict**: **stands**, ruled by the shepherd of briefs #16

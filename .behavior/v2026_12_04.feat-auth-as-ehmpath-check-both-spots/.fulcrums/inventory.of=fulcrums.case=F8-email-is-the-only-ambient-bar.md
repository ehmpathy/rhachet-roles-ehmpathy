# F8 — is the email the only bar on the ambient spot?

- **the gap**: a box can carry an ehmpath git email and a human's gh login. in the pull family, `as-ehmpath` would then act under the human's token with the robot's label
- **fork**: (a) the email alone, as seed S1 and the bhuild twin set it · (b) also check the gh login itself, by the same bot check F3 uses
- **first best guess**: (a), at 70%, for parity with the twin
- **verdict**: **overruled to (b)** by the wisher (seed S2). the spec asks for an ehmpath *token*, and a human's gh login on a box with an ehmpath email is not one. the ambient spot now runs: the email check (S1, so a human box never reaches gh), then `gh auth token`, then the token's login via graphql `viewer`, then `is_one_seaturtle_identity_name` on that login. a login that fails the check, or cannot be read, is that spot's miss
- **the twin**: rhachet-roles-bhuild's `getEhmpathTokenFromAmbient.ts` gates on the email alone (read via `--tree`, 2026-12-04). the pr names that gap so the twin can follow
- **rework**: clean — one predicate in the ambient spot
- **where**: `fetch_github_token_ambient`

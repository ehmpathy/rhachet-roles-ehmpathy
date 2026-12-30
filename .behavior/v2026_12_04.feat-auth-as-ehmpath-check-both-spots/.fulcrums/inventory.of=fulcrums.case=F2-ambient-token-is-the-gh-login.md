# F2 — the ambient token and the ambient identity

- **fork**: the ambient token from (a) `gh auth token`, the stored login · (b) `GITHUB_TOKEN` / `GH_TOKEN` in the env · (c) the keyrack grove key `@all.prep.GITHUB_TOKEN`
- **taken**: (a), read as `env -u GH_TOKEN -u GITHUB_TOKEN gh auth token`, gated first on `git config user.email` (F1). this is the bhuild twin's choice, so both roles read one ambient spot. `as-human` already strips both env tokens and leans on the stored login, so the probe must strip them too, or an env token would pass the probe and never reach the call
- **rework**: clean — one communicator, `fetch_github_token_ambient`
- **confidence**: 90%
- **where**: `skills/git.commit/keyrack.operations.sh`

# F1 — what counts as an ehmpath email

- **fork**: (a) only `@ehmpath.com` · (b) only the declared seaturtle addresses · (c) both
- **taken**: (c), as the bhuild twin does. the declared addresses come from this repo's own roster in `git.commit/keyrack.operations.sh`: `SEATURTLE_STANDARD_EMAIL`, `SEATURTLE_APP_BOT_EMAIL`, `SEATURTLE_CLONE_EMAIL`. one predicate, `is_ehmpath_email`, composes the extant `is_one_seaturtle_identity_email` and `is_one_seaturtle_identity_clone`, so the roster keeps one owner
- **rework**: clean — one predicate
- **confidence**: 85%. the clone box's git config carries the clone noreply (this tree's git user is `Seaturtle of'Ehmpathy`), so a domain-only check would refuse the very box the wish serves
- **where**: `skills/git.commit/keyrack.operations.sh`

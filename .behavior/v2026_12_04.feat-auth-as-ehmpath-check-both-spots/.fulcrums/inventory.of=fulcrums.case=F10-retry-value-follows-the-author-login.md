# F10 — the retry value a foreign-author refusal names follows the author's login

- **fork**: when a pull-family write finds a comment or pull another login wrote, which `--auth` value does the fix name?
  - (a) one value by the spot that paid, as before: keyrack or env → `as-human`, ambient → `as-ehmpath-via-keyrack`
  - (b) two values, the second the other robot spot, on every refusal
  - (c) one value by the author's login: a robot author → the other robot spot; a person author → `as-human`; no author known → (a)
- **taken**: (c). with two robot spots, the same caller can author under `ehm-seaturtle` (ambient) or `seaturtle[bot]` (keyrack). the author's login says which one wrote it, so the fix names the one value that can match. (b) was built first and showed `--auth as-ehmpath-via-ambient   # if surfer-kai is that login` for a person author, a fix that can never pay
- **rework**: clean — one transformer, `as_auth_other <auth> [author]`; four callers pass the author
- **confidence**: 85% — the robot-author case is exercised by stub only; no live pr yet has both robot spots on one key
- **where**: `skills/git.pull.comment/git.pull.comment.operations.sh` (`as_auth_other`), callers in `git.pull.comment.set.sh`, `git.pull.comment.del.sh`, `git.pull/git.pull.operations.sh`
- **proof**: `git.pull.comment.integration.test.ts` [case22] [t4] — a key `seaturtle[bot]` wrote, under the keyrack token, names `--auth as-ehmpath-via-ambient` and never `as-human`; [case6] keeps `as-human` for the person `surfer-kai`

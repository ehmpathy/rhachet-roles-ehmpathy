# F6 — the real-gh suite fails loud on an absent token; it never skips

- **the fork**: an absent `EHMPATHY_SEATURTLE_GITHUB_TOKEN` throws a `ConstraintError` (the suite goes red); or the suite skips when the key is absent (r7 blocker.1, i003)
- **two lanes demand opposites**
  - r2 mech-failhides, blocker.2 (i002): the `given.runIf` gate is a forbidden silent skip; register the cases and let `getToken` fail loud. conceded and repaired
  - r7 arch-hazards-behavior, blocker.1 (i003): make absence a skip, not a throw
- **taken**: fail loud. the repo's codified rules decide it
  - `rule.forbid.failhide` (tests) lists `given.runIf` as forbidden: an absent resource fails loud, never skips
  - `rule.require.failfast` (tests): an absent resource throws a `ConstraintError` with a hint
  - `rule.forbid.integration.mocks`: an integration test proves the real call; the mocked suites prove the contract only as far as the fake is true
  - ci supplies the key: `.agent/keyrack.yml` declares it under `env.test`, and ci exports declared keys through the keyrack firewall. so the red is local to a host with no key, and the hint names the narrow fix
- **the part of r7 that is right, repaired**: the suite pinned a mutable remote value, the merged pr's title. it now pins the shape alone (status MERGED, which a merged pr never leaves; the title a string)
- **rework**: clean — a gate is one line per case; the peer suite `git.pull.watch.github.real` carries the `TEST_LIVE` gate as precedent, if the commander prefers it
- **confidence**: 70%. the residual is that the repo has both shapes: the codified rule says fail loud, and one extant live suite gates. the commander settles which wins
- **where**: `src/domain.roles/mechanic/skills/git.release/git.release.real.integration.test.ts`
- **verdict**: open

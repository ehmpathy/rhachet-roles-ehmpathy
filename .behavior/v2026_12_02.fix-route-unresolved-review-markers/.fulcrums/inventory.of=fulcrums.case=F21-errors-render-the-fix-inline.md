# F21 — error renders keep the fix inline, not in a `🥥` block

- **the fork**: a reviewer (i001: repo-rules nitpick 2) reads `rule.require.coconut-hints` as owed to error renders too. (a) an error tree names its `fix:` line inline, as every ehmpathy skill error does today · (b) lift each next-move command into a `🥥 did you know?` block
- **taken**: (a)
- **why**:
  - an error's fix is part of the diagnosis (`rule.require.errors-name-the-fix`); a `🥥` block is for a hint the human may skip, a fix is not skippable
  - the extant skills (`git.commit`, `git.release`) keep `fix:` inline; a split in this one skill would break the house shape
- **rework**: clean — move the lines in `markers.sh`, `init.sh`, `declapract.upgrade.sh`, then resnap
- **confidence**: 70% — the coconut rule names refusals too
- **where**: `skills/declapract.upgrade/markers.sh`, `init.sh`, `skills/declapract.upgrade.sh`
- **verdict**: —

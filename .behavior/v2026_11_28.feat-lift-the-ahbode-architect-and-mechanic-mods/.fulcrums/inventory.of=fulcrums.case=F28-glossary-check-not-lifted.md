# F28 · `glossary.check` is not lifted; the briefs and the lint say so plainly

## .the fork

lifted briefs and the `domain.operations.lint` header cited `rhx glossary.check` and `glossary.json`, which live only in the source repo's own `.this` tools. the lint reads a glossary when given one and else falls back to its default qualifier set.

- (a) reword: the check is conditional ("where the repo keeps a glossary check"); the howto says the tool ships in no package here and gives a `grepsafe` fallback; the lint docs declare the default set (expected/detected) and that an absent `--glossary` path exits 2
- (b) lift `glossary.check.sh`, `glossary.scan.awk`, and a seed `glossary.json` into architect skills, with a jest suite

## .taken: (a)

a published brief must not cite a repo's own `.this` glossary files (bhrain `hazard.published-brief-cannot-cite-the-repo-glossary`). a glossary is per repo; a seed here would ship one repo's words to every crew.

## .rework: clean

(b) only adds files and repoints a few lines.

## .confidence: 80%

## .where

`domain.language/names/kind=_/howto.check-names-against-the-glossary.md` and its citers; `domain.operations/howto.lint-the-operation-graph.md`; `skills/domain.operations/domain.operations.lint.{sh,js}` headers

## .verdict

best-guess.

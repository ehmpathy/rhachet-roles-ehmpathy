# F6: references that dangle upstream

## .the fork
eleven lifted files cite tools or rules that live only downstream: `rhx glossary.check` and `glossary.json` (ahbode `.this`), and `rule.require.facts-table-in-blueprints` (ahbode's behaver mod, a bhuild role).
- (a) lift as is; catch reseed dreams for the absent tools
- (b) edit each citation away; breaks lossless
- (c) widen scope and lift `glossary.check` too; out of the wish's file list

## .taken
(a). the wish bounds the file list. the lint runs without the glossary (it falls back to the `expected`/`detected` set). a tool dangle costs a crew one "skill not found" and no wrong verdict. the rule dangle costs more: the lint's `facts-table` flag blocks every blueprint with no `## facts` table, no keep excuses it, and the rule it cites is not in the lift. the flag's message names the fix (one entry per derived fact), so a crew can still clear it; `domain.operations.lint.integration.test.ts` `[case6][t0]` pins that path, and vision case=10 walks it.

the pr body lists each dangled citation beside its reseed dream, so the commander meets each gap and its follow-up in one place (C27).

## .rework
clean: a later lift of `glossary.check`, or a reseed to bhuild, closes each dangle.

## .confidence
80%.

## .where
- `domain.language/names/kind=_/`: `howto.check-names-against-the-glossary`, `rule.forbid.ungrounded-words-in-names`, `rule.require.grade-names-against-their-set-and-callers`, `rule.require.symmetric-qualifier-sets`
- `domain.language/terms/`: `rule.forbid.mixed-synonym-families`, `rule.forbid.overloaded-terms`
- `domain.operations/`: `catalog.of=decomposition-rules`, `howto.lint-the-operation-graph`, `rule.forbid.public-steps-of-a-fact`
- `skills/domain.operations/`: `domain.operations.lint.sh`, `domain.operations.lint.js`

## .verdict
open

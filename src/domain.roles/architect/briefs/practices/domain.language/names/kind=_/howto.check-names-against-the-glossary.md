# howto.check-names-against-the-glossary

## .what

`rhx glossary.check` splits each name into its words and looks each word up in the glossary, so a
name's verdict is a computation, never a judgment by eye. it grades one name at a time.

```sh
rhx glossary.check --from path/to/blueprint.md
rhx glossary.check --from path/to/blueprint.md --context <bounded-context>   # + the pidgin check
rhx glossary.check --names 'getOneLessonPriceExpected,LessonPack'
```

## .verdicts

| verdict | the name stands | effect |
|---|---|---|
| ✅ allowed | only words of the house grammar, a term cluster, or the context | pass |
| ⛔ forbidden | a synonym-family member, a forbidden word, a pidgin word, or a forbidden shape (`For` in a name, two or more connectives) | exit 2 |
| ⚠️ extant | a forbidden word in a name the codebase already has | rename debt, cite it as code |
| ⚠️ soft | a word a term cluster lists as a synonym | verify the sense |
| ❓ absent | a word no glossary has | discover a term, or rename (`--strict` fails it) |

## .which rules it enforces

- `rule.forbid.mixed-synonym-families`, `rule.forbid.pidgin-terms` (in `domain.language/terms`)
- `rule.forbid.chained-connectives-in-names` (in `names/kind=contract`)
- `rule.forbid.ungrounded-words-in-names`, `rule.always.audit-every-name-on-the-first-name-defect` (here)

an ❓ absent word is where `terms/` begins: a word worth a term owes a discovery and a
`domain.terms` record before it enters the glossary.

## .where it lives

the skill and its scanner sit in `.agent/repo=.this/role=any/skills/` (`glossary.check.sh`,
`glossary.scan.awk`), beside the glossary they read (`briefs/domain.terms/glossary.json`). the
pretooluse term hooks share that one scanner, so the skill stays with it.

## .see also

- `domain.operations/howto.lint-the-operation-graph.md` — the peer that grades names against each other

---

written by human + beaver 🦫

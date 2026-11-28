# howto.lint-the-operation-graph

## .what

`rhx domain.operations.lint` grades a set of operations against each other: twins, chain edges, and
the homes of each derived fact. a word lint grades one name at a time, by its words; this lint finds
the defects that live between names.

```sh
rhx domain.operations.lint --from path/to/blueprint.md
rhx domain.operations.lint --paths-with '.behavior/**/3.3.*.md' --paths-wout '**/*.taken.*'
```

stdout ends in the reviewer contract (`N blockers`, `N nitpicks`), so a guard can run it as a lane.

## .what each flag enforces

| flag | defect | rule | home |
|---|---|---|---|
| orphan-twin | `…Expected` with no `…Detected`, or the reverse | `rule.require.symmetric-qualifier-sets` | `domain.language/names/kind=_` |
| twin-shape | twins whose inputs differ | `rule.require.symmetric-qualifier-sets` | `domain.language/names/kind=_` |
| qualifier-lead | a qualifier right after the verb, ahead of the noun | `rule.require.symmetric-qualifier-sets` | `domain.language/names/kind=_` |
| pipe-through | an op whose every chain edge goes to one op | `rule.forbid.public-steps-of-a-fact` | `domain.operations` |
| double-home | one op in two facts entries, or two entries on one input and basis | `rule.require.one-home-per-computation` | `domain.operations` |
| facts-table, and its stale-entry flag | no `## facts` table, or an entry that names an op found nowhere else | `rule.require.facts-table-in-blueprints` | `domain.operations` — declared inline in `catalog.of=decomposition-rules` |

## .the qualifier sets

the twin flags read their qualifier sets from `house.qualifierSets` in a glossary file:
`<role>/briefs/domain.terms/glossary.json`, or the path passed as `--glossary`. no package ships
that file, so the default set applies: `expected` / `detected`. a `--glossary` path that names an
absent file exits 2, so a typo never swaps the sets in silence.

## .it sees operations through their names

a blueprint gives the lint no code, so it reads the graph from names alone: the verb lead marks an
op, the name's words mark its twin, and a name in another op's entry marks a chain edge. so the
decomposition flags rest on the name grammar in `domain.language/names/kind=contract`
(`rule.forbid.names-that-misname-the-output`, `rule.forbid.chained-connectives-in-names`):

- only the verb leads `get`, `gen`, `set`, `del`, `is`, `as`, and `cron` mark an op. a name with
  another lead is invisible to every flag
- a name that breaks the grammar hides its op, and a defect behind it passes silently
- it reads `.md` files only, never code: a computation re-run inline in an op body is not seen
- a clean lint proves the names agree with each other; it never proves the decomposition is sound.
  a brain reviewer still grades what names do not show

## .escape

a set left open on purpose declares it in the artifact:
`domain.operations.lint: keep <name> — <reason>`.

## .see also

- `skills/domain.operations/domain.operations.lint.integration.test.ts` — the clamp: the bad fixture fails, the good one passes
- `domain.language/names/kind=_/howto.check-names-against-the-glossary.md` — the per-name peer
- `catalog.of=decomposition-rules` — the seven layers this lint enforces in part
- `define.domain-operation-grains` — what an op is

---

written by human + beaver 🦫

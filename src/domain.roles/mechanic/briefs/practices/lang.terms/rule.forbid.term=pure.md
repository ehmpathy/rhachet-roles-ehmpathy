### .rule = forbid-term-pure

#### .what
the term `pure` is forbidden — `pure`, `impure`, and `purity`. a procedure with no side effects already has one ubiquitous name: **transformer** (`define.domain-operation-grains`, architect). say transformer; for the trait alone, say what it is

#### .scope
- code: variable names, type names, comments, test titles
- docs: markdown, briefs, prompts
- comms: commit messages, pr descriptions
- the bare word: the hook blocks it at write time
- `purely`, `purpose`, `purge`, and `purify` are not banned; the hook passes them
- compound identifiers (`isPure`, `PureComponent`): in scope where they are yours, but the hook passes them — a camel hump carries no word boundary — so review catches them

#### .why
- **one concept, one word** — the domain names a procedure with no side effects a transformer, beside its peers communicator and orchestrator. "pure procedure" is a second word for the same concept (`rule.require.ubiqlang`, `rule.forbid.domain-term-synonyms`)
- **transformer names the role, pure names a trait** — a transformer computes, and orchestrators compose it; "pure" says what it lacks, not what it does
- **the trait has plainer words** — "no side effects", "deterministic" say exactly which trait is meant: a pure procedure returns identical values for identical arguments and has no side effects ([pure function](https://en.wikipedia.org/wiki/Pure_function)); a reader of "pure" must guess which half was meant, or both
- **the everyday senses collide** — unmixed ("pure typescript"), a degree ("pure luck"), a substance with no additive; each reads beside the technical sense in prose

#### .senses conflated by "pure"

| sense | 👍 sharper word |
| --- | --- |
| a procedure with no side effects | `transformer` |
| a procedure at the i/o boundary ("impure") | `communicator` |
| the trait: same output for same input, no side effects | `no side effects`, `deterministic` |
| the opposite trait | `has side effects` |
| unmixed with another part | `only`, `plain`, `homogeneous` |
| a degree ("pure luck") | `mere`, `sheer` |
| a substance with no additive | `unadulterated`, `undiluted` |

#### .exempt
- a verbatim quote (a title, a cited sentence), and a url
- a name a library dictates (`React.PureComponent`, a `pure` annotation in a bundler): retry the write unchanged
- the briefs and the blocklist record that name the term itself: retry unchanged

#### .enforcement
- use of `pure`, `impure`, or `purity` outside the exempt cases = **BLOCKER**
- the `pretooluse.forbid-terms.blocklist` hook blocks the first write of the bare word; a deliberate retry passes, for the exempt cases above
- extant uses are swept on touch (`rule.prefer.wickup-touched-prose`), never in a mass rewrite

#### .see also
- `define.domain-operation-grains` (architect) — transformer, communicator, orchestrator
- `catalog.of=term-kind.term=procedure` — where transformer sits among the kinds of procedure
- `rule.forbid.term=function` — the peer ban; its paradigm sense points to declarative, its no-side-effect sense to transformer
- `rule.forbid.term=pure.example=demo` — a 👎/👍 demo
- `philosophy.why-we-ban-terms` — why a heavy word gets banned

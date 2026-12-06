### .rule = forbid-term-match

#### .what
the term `match` is forbidden — `match`, `matches`, and `matched`. it says two things relate, and never says how: equal, fit a pattern, found by a search, or paired. name the relation

#### .scope
- code: variable names, type names, comments, test titles, log lines
- docs: markdown, briefs, prompts
- comms: commit messages, pr descriptions
- the bare word: the hook blocks it at write time; `matching` is a gerund, which `rule.forbid.gerunds` blocks
- `mismatch`, `matcher`, and `rematch` are not banned; the hook passes them
- compound identifiers (`toMatch`, `toMatchSnapshot`, `isMatch`): the hook passes them — a camel hump carries no word boundary. a library's own name stays; review catches one of yours

#### .why
- **exact, partial, or fuzzy?** — "the hashes match" is equality; "the path matches the glob" is a fit; "3 matches" is a search hit. a reader must guess which compare ran, and a wrong guess hides a defect: a fuzzy fit read as equality
- **the relation has a word** — equals, fits, satisfies, found, pair; each says which compare ran
- **it is overused** — it stands in for every compare, so it carries no information past "related"

#### .senses conflated by "match"

| sense | 👍 sharper word |
| --- | --- |
| two values are equal | `equals`, `is equal` |
| a value fits a pattern, a shape, or a criterion | `fits`, `satisfies` |
| a search result | `hit`, `result`, `found` |
| two parts that go together | `pair`, `counterpart` |
| a game | `heat`, `contest` |

#### .exempt
- a verbatim quote (a title, a cited sentence), and a url
- a name a language, library, or protocol dictates (`str.match(re)`, `expect(x).toMatch(...)`, the `If-Match` header): retry the write unchanged
- the briefs and the blocklist record that name the term itself: retry unchanged

#### .enforcement
- use of `match`, `matches`, or `matched` outside the exempt cases = **BLOCKER**
- the `pretooluse.forbid-terms.blocklist` hook blocks the first write of the bare word; a deliberate retry passes, for the exempt cases above
- extant uses are swept on touch (`rule.prefer.wickup-touched-prose`), never in a mass rewrite

#### .see also
- `rule.prefer.expected-detected` (architect) — the pair for a compare of declared against observed
- `rule.forbid.gerunds` — blocks `matching`; its suggestion is fits, equals, found
- `rule.forbid.term=match.example=demo` — a 👎/👍 demo
- `philosophy.why-we-ban-terms` — why a heavy word gets banned

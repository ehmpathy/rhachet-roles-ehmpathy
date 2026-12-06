### .rule = forbid-term-function

#### .what
the term `function` is forbidden — `function`, `functions`, `functional`, `functionally`, `functionality`. it names a unit of code of any kind, a purpose, a paradigm, an absence of side effects, and a part that works. our code is arrow-only (`rule.require.arrow-only`), so the word names no construct of its own: say which procedure you mean

#### .scope
- code: variable names, type names, comments, test titles
- docs: markdown, briefs, prompts
- comms: commit messages, pr descriptions
- the bare word: the hook blocks it at write time
- `malfunction`, `MalfunctionError`, `dysfunction`, and `functor` are not banned; the hook passes them
- compound identifiers (`getFunctionName`): in scope where they are yours, but the hook passes them — a camel hump carries no word boundary — so review catches them

#### .why
- a reader must guess which sense was meant: a unit of code? a rule with no side effects? a purpose? a paradigm? "it works"?
- the unit-of-code sense hides the kind. an operation, a command, and an endpoint owe different contracts; "function" names none of them (`catalog.of=term-kind.term=procedure`)
- the paradigm sense hides the axis that matters here. our rules turn on **declarative vs imperative** — does it name an end or a step (`rule.prefer.converge-escalate`); "functional" names neither pole

#### .why declarative replaces functional
- the functional paradigm is one subparadigm of the declarative paradigm: "functional programming is a subset of declarative programming" ([programming paradigm](https://en.wikipedia.org/wiki/Programming_paradigm))
- declarative names the trait we want — say "what the program must accomplish in terms of the problem domain, rather than … how to accomplish it", in contrast with imperative code, which "implements algorithms in explicit steps" ([declarative programming](https://en.wikipedia.org/wiki/Declarative_programming))
- so the genus says the point, and pairs with its opposite: declarative / imperative. "functional" pairs with naught a reader can name
- the bound: **no side effects** is a separate axis. a procedure that returns the same output for the same input and has no side effects ([pure function](https://en.wikipedia.org/wiki/Pure_function)) can still loop inside, imperative in its steps. where "functional" meant no side effects, say **transformer** (`rule.forbid.term=pure`), not declarative

#### .senses conflated by "function"

| sense | 👍 sharper word |
| --- | --- |
| a unit of code | `procedure` — or its kind: `operation`, `command`, `endpoint` |
| a domain operation, by its effect | `declarative operation`, `imperative operation` |
| an input-to-output rule with no side effects | `transformer` |
| the paradigm that says what, not how | `declarative` |
| what a part is for | `purpose`, `role` |
| a part that runs ("the build is functional") | `works`, `operational` |
| requirements or tests of behavior | `behavioral`, `acceptance` |
| what a product does ("functionality") | `behavior`, `feature` |
| a social event | `event` |

#### .exempt
- a verbatim quote (a title, a cited sentence), and a url
- a name a language or library dictates — `typeof x === 'function'`, the `Function` type, a vendor's `functions` api. the name is not yours to change: retry the write unchanged
- the briefs and the blocklist record that name the term itself: retry unchanged

#### .enforcement
- use of a banned form outside the exempt cases = **BLOCKER**
- the `pretooluse.forbid-terms.blocklist` hook blocks the first write of the bare word; a deliberate retry passes, for the exempt cases above
- extant uses are swept on touch (`rule.prefer.wickup-touched-prose`), never in a mass rewrite

#### .see also
- `catalog.of=term-kind.term=procedure` — the kinds of procedure, one word each
- `rule.forbid.term=function.example=demo` — a 👎/👍 demo
- `rule.prefer.converge-escalate` — the declarative / imperative axis, by what a re-run does
- `rule.require.arrow-only` — why the keyword never lands
- `philosophy.why-we-ban-terms` — why a heavy word gets banned
- `rule.forbid.term=fold` · `rule.forbid.term=map` — peer bans on words of the same paradigm

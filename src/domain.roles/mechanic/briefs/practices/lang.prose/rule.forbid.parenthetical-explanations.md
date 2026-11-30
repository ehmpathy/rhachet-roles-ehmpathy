# rule.forbid.parenthetical-explanations

## .what

no explanations in parentheses. a clause that explains, qualifies, or gives a reason goes in its own words: a sub branch, a second sentence, or a clause after a comma or colon. never tucked inside `( )`.

parentheses may hold a **value**, never a **reason**: an elapsed time `(12s)`, a count `(3)`, a unit, an abbreviation's expansion.

## .scope

- cli output: tree lines, error messages, hints, status rows
- logs: error strings, debug lines
- docs: briefs, readmes, comments, commit and pr bodies

exempt: code syntax, verbatim quotes, markdown link targets.

## .why

- **a parenthesis says "skip me"** — the reader learns to skip it, so the reason it holds goes unread
- **it hides a second idea in one line** — two claims fused into one, against `rule.prefer.one-instruction-per-sentence`
- **in a treestruct it breaks the shape** — a reason is a child of its line; it belongs one branch down (`rule.forbid.treestruct-indented-text-as-children`)
- **it reads as an afterthought** — an explanation worth a write is worth its own line

## .the test

read the text inside the parentheses. is it a value, or a clause with a verb or a reason?

- value → keep
- clause → lift it out: a sub branch, a new sentence, or `, since …` / `: …`

## .examples

| 👎 explanation in parens | 👍 lifted out |
|---|---|
| `past the 420s bound (default: the 7 minute budget per --what type)` | `past the 420s bound` + sub branch `├─ 7 minutes is the max any --what type should take, as a best practice budget` |
| `🌙 not run: format (the call stopped at lint)` | `🌙 not run: format, since the call stopped at lint` |
| `⏳ src/a.test.js (unfinished at the cut)` | `⏳ src/a.test.js, unfinished at the cut` |
| `--timeout 421 is past the 7 minute budget (420s max per type)` | `--timeout 421 is past the 420s max per type, the 7 minute budget` |

👍 values stay: `⏱️ too slow (12s)` · `matched: 3 files` · `🎉 passed (4s)`

## .enforcement

- an explanation, reason, or qualifier in parentheses = **blocker**
- a value in parentheses = allowed

## .see also

- `rule.prefer.one-instruction-per-sentence` — one claim per sentence
- `rule.forbid.rambles` — the neighbor smell
- `rule.forbid.treestruct-indented-text-as-children` (ergonomist) — depth means ownership; a reason is a child branch

# howto.dimensional-decomposition.example=negative.the-converger-walk-cut-from-eight-cells-to-six

an example of `howto.dimensional-decomposition`, section `.test the walk before you trust it`: a grid that looked full, said it passed, and did not.

source: the tactics of a converger (`catalog.of=tactic.converger._`, domain.operations).

## .the grid, as first drawn

four facets × two homes, eight cells, each with a tactic. four "compositions" beside it. one line under it: "the dimensions pass three tests: disjoint, exhaustive, independent."

| facet \ home | upstream | ours |
|---|---|---|
| `key` | adopt-unique-key | supply-exid |
| `read` | get-from-upstream | find-own-record |
| `record` | trust-upstream-record | record-ref |
| `lock` | key-the-call | claim-record |

no test had been run cell by cell. the line was a claim.

## .the tests, run

| test | what it found | the repair |
|---|---|---|
| **no twin axes** | `read` ("how is what-is learned?") and `record` ("where is the outcome kept?") could not disagree in any cell | one facet: `record` |
| **no filler cell** | "trust the upstream's record" named no move: we do naught there. it was written in so that `record` had a tactic at each home | the cell left with its twin axis |
| **each name against every cell it covers** | `lock` was true in one cell (a guarded status under an optimistic lock) and false in its peer (an idempotency key locks naught) | the facet is `exclusion` |
| **each name against the document's own terms** | a facet named `key` sat beside the term `idempotency key`, which belonged to another facet | the facet is `identity` |
| **one question per axis** | the four compositions mixed "where is the outcome known?" with "how is a race closed?" | three compositions answer the first; the second is a tactic they borrow |
| **why, not how** | "which home?" was answered by what the upstream offers: a mechanism | the reason under it: the upstream tracks the entity, or only an event |
| **each name against every cell it covers**, on the second axis | `upstream` and `ours` failed where the step lands on our own database | a walk of its own: `.example=positive.axis-names-for-the-converger-walk` |

## .the grid, after

three facets × two enforcers, six cells, three compositions.

| facet \ enforcer | supplier | converger |
|---|---|---|
| `identity` | adopt-unique-key | assign-exid |
| `record` | get-from-supplier | set-own-record |
| `exclusion` | exclude-via-idempotency-key | exclude-via-record-status |

## .what it shows

- **"exhaustive" invites filler.** a test that asks only "is every cell filled?" rewards a non-move. ask what each cell does
- **the three classic tests check cells, not axes.** disjoint, exhaustive, and independent all passed while two axes asked one question
- **a name is tested where it was not born.** each failed name was true of the cell that came to mind first
- **the author could not see it.** every repair came from a reader who asked "what does this word mean here?" one cell at a time

## .see also

- `howto.dimensional-decomposition` — the method, and the tests
- `howto.dimensional-decomposition.example=positive.axis-names-for-the-converger-walk` — the names of the second axis

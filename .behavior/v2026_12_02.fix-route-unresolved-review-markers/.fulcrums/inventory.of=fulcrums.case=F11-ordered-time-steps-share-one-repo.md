# F11 — `[t0]` then `[t1]` in one `given` share one temp repo, on purpose

- **the fork**: case10 (red, then the line fixed, then green) and case14 (refresh, then re-run) mutate one temp repo across `when` blocks. a reviewer asked for each `when` to own its own repo. (a) one repo per `when` · (b) keep the time steps on one repo
- **taken**: (b)
- **why**:
  - the clamp IS a sequence: red with a marker, then green once that same marker is fixed. on two repos, `[t1]` would prove "a repo with no marker is green", which is not the claim; the claim is that the fix turns this repo green
  - case14 `[t1]` proves idempotency: a re-run over the route `[t0]` refreshed. a fresh repo cannot show convergence
  - jest runs the tests of one file in registration order, serially; this suite sets no `concurrent`. the `[tN]` labels are the given/when/then convention for ordered time steps (`howto.write-bdd`)
- **rework**: clean — a `beforeAll` per `when` would rebuild the condition each step needs
- **confidence**: 88%
- **where**: `declapract.upgrade.integration.test.ts` case10, case14
- **verdict**: —

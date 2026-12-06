# F25 — the `rhx route.bind.set` write is a sanctioned mock exception

- **the fork**: a reviewer (i003: mech-external-contracts) asks for a real `rhx route.bind.set` test, or a recorded mock exception. (a) record the exception: the bind write stays on a stub, the read is real (case27) · (b) a real write in an isolated checkout, then a real read round-trip
- **taken**: (a)
- **why**:
  - a real write mutates the branch's bind. bhrain reads the bind of the nearest bound checkout, so a write from a nested temp repo can land on this repo's own branch bind, which is the route the driver drives
  - the skill reads only the exit code of the write; the stub cues each exit (0, fault) that the code branches on
  - the write is a bhrain contract, proven by bhrain's own tests; this repo's guard suite drives bhrain's real engine over the refreshed route
- **rework**: clean — add the round-trip test once an isolated checkout is paved for tests
- **confidence**: 65% — an isolated checkout may be cheap, and this call has not been tried
- **where**: `skills/declapract.upgrade/init.sh`; the `.mock` blocks in `declapract.upgrade.integration.test.ts`
- **verdict**: —

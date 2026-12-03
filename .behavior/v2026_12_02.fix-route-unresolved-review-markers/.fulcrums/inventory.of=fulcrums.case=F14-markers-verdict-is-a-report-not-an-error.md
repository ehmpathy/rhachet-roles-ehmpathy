# F14 — the `markers` refusal is a judge verdict, so it opens with `passed:`, not a `ConstraintError` header

- **the fork**: a reviewer asked the exit-2 marker report to carry a `✋ ConstraintError:` header. (a) add the header · (b) keep the verdict shape
- **taken**: (b)
- **why**:
  - the output is a guard judge's verdict. bhrain reads the first `passed:` and the first `reason:` (`asGuardJudgeVerdictMarks.js`), then renders its own refusal, which names the guard and the reason. a second error header would print above bhrain's own
  - the class is not lost: exit 2 is the constraint code (`rule.require.exit-code-semantics`), and the reason names the stone to act at
  - the true errors of this command do carry their headers: `✋ ConstraintError: not a git repo`, `💥 MalfunctionError: git grep failed`, `💥 MalfunctionError: git not found on PATH`
  - the vision's stdout gallery (sample 1, approved) fixed this shape
- **rework**: clean — one echo line, plus a snapshot
- **confidence**: 80%
- **where**: `declapract.upgrade/markers.sh`
- **verdict**: reversed to (a) at review i002 (mech-failhides). its premise was wrong: the banner already precedes `passed:` and bhrain's unanchored grammar still reads it, so a header after the banner breaks no parse. the refusal now opens `✋ ConstraintError: @declapract:review markers stand, so the route may not pass`, as every other exit-2 report in this repo does

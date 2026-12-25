# F7: `asWrappedCommands` and `asUnaccountedCommands` both stay

## the fork

- **A (taken)** — keep both predicates; this route only rewrote `asWrappedCommands`' prose and
  dropped the `rhachet roles boot` carve-out from `asUnaccountedCommands`
- **B** — make one the authority: `asWrappedCommands` becomes a filter over
  `asUnaccountedCommands`' result, or folds into it

## taken, and why at the time

the two predicates answer different questions. `asUnaccountedCommands` asks "is it the one kind
this role registers?" and flags every other shape. `asWrappedCommands` names one specific
regression, the `rhachet run --init` wrapper that lever B removed, so a re-stamp fails with that
cause named rather than as a generic "unaccounted" line. both predate this route on main; B is a
refactor of shared test leaves with three call sites, outside the wish.

## rework

clean — two leaves, three test call sites, no prod caller.

## confidence, and why it is low

88%. the overlap is real: every wrapped command is also unaccounted, so one assertion is
redundant in what it catches, though not in what it says.

## where

- `src/domain.operations/hooks/asWrappedCommands.ts`
- `src/domain.operations/hooks/asUnaccountedCommands.ts`

## verdict

awaits council.

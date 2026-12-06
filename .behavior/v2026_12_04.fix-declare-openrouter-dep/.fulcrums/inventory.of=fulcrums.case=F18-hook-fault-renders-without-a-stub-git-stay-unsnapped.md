# F18 — hook fault renders that need a stub git stay unsnapped

## .the fork

peer review (5.3, i003 r002 nitpicks 2 and 4) asks for snapped renders of the faults a hook reaches only when git or grep fails: the lock hook's malfunction and index-mismatch halt, and the secrets hook's grep fault and list-staged-files fault.

options:

- **plant a stub git or grep on the path of each test** — drives each branch; costs a fake of a tool whose real faults it can only imitate
- **declare the deferral** — each branch is a fixed printf behind the hook's `set -eu` and failfast exits; the real fault of the common case (a damaged blob) is already driven and snapped

## .taken, why

declare the deferral in the verification table. the damaged-blob case drives the real git fault of the same hook; the other renders differ in one fixed line, and no shipped harm follows from them.

## .rework

clean — add stub executables to the temp repo path and snap each render; one test file per hook.

## .confidence — 65%, why not higher

the reviewer may rule that a reachable variant is snapped live, never carved out, and that a stub is cheap, as the yalc stubs were.

## .where

- `src/.test/check.timestamps.lock.integration.test.ts`
- `src/.test/check.secrets.integration.test.ts`

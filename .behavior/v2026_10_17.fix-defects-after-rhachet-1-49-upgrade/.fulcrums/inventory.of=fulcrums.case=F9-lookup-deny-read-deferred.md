# F9 — the lookup's allow-only verdict is deferred, not fixed here

## .the fork

`rhx permissions.get --for` reads only allows, so a command that a deny refuses can read as
`pre-approved`. this round either:

- **A.** fixes the lookup to read the deny list too
- **B.** defers it to a dream, and ships the gate fixes alone

## .taken: B, and why at the time

the gates are correct: claude's deny list and the decide seam both refuse the org self-grant, and
the compose clamp proves the seam's verdict. only the lookup misleads. the lookup path is main's
copy, adopted whole at the rebase (F8); a deny read reshapes its render and the snapshots of its
whole suite. that is a ripple past this diff, so it fails CLEAN.

the work: `.dream/v2026_12_25.fix.permissions-get-reads-allows-only.md`.

## .rework: clean

the deny read is additive to the lookup path. no caller of this round leans on the allow-only
verdict.

## .confidence: 80%, and why it is not higher

- a lookup that says "pre-approved" for a denied self-grant could lead a driver to try it. the gate
  then refuses it, so the harm is a wasted call, not a grant. a stricter read calls that urgent
- the snapshot ripple is estimated from the lookup suite's size, not measured

## .where

`src/domain.roles/mechanic/skills/permissions.get.sh`; the dream above.

## .verdict

awaits the council at the route's end.

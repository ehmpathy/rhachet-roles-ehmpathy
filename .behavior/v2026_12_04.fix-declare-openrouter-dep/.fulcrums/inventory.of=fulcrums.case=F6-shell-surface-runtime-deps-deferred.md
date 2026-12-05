# F6 — the shell surface's undeclared runtime deps are caught as a dream, not fixed here

## .the fork

`src/domain.roles/librarian/skills/cluster/cluster.sh:87` runs `exec npx tsx "$SKILL_DIR/cluster.js"`. `tsx` is a devDependency. a consumer who runs the published librarian `cluster` skill depends on a package this package never declares — the same defect class as openrouter, on a surface the TypeScript clamp (F3) cannot read.

- **fix it here** — declare `tsx`, or have the skill run plain `node` on the built `.js`, and extend the clamp to shell `npx <bin>` calls
- **catch it as a dream** — this route fixes the link/upgrade path the wish names; the shell surface gets its own route

## .taken, why

dream. the wish's outcome is "a fresh install links and upgrades"; `cluster.sh` sits on neither path (it runs only when a consumer invokes that skill). its fix is a contract choice of its own (declare a dev tool as a runtime dependency, or drop `tsx` from the invocation), and a shell-call clamp is a second parser. pulled into this diff it fails CLEAN.

dream: `.dream/v2026_12_04.fix.cluster-skill-runs-tsx-a-devdependency.md`

## .rework

clean — a later route; no ripple into this one.

## .confidence — 75%, why not higher

a reviewer may weigh "fix the class" above "fix the path": the vision already widens scope to xai on that argument.

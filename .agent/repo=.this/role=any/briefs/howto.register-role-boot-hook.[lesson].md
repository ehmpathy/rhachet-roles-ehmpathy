# howto: boot a role's briefs and skills at session start

## .what

to boot briefs and skills at session start, a role needs two things:
1. a `boot.yml` file that defines what to boot
2. a `boot` property in `get<Role>Role.ts` that points to the boot.yml

no hook. rhachet renders the boot itself.

## .why

- `boot.yml` names which briefs and skills to load, and how (say vs ref)
- the `boot` property tells rhachet where to find the boot.yml
- rhachet (≥ 1.49) renders every linked role's boot into the repo actor's `boot.md`, which the
  actor's `CLAUDE.md` imports (`@boot.md`). every session — enrolled or plain — reads it at start

**without boot.yml, all briefs get said** — this bloats context. boot.yml narrows to only what's needed.

## .how

### 1. create boot.yml

```yaml
always:
  briefs:
    say:
      # briefs under "say" are loaded into context (agent sees full content)
      - briefs/practices/my-important-brief.md
      - briefs/practices/another-critical-brief.md

    ref:
      # briefs under "ref" are referenced only (agent knows they exist)
      - briefs/practices/supplemental-info.md
      - briefs/practices/detailed-examples.md
```

**say vs ref:**
- `say` — brief content is injected into the session context; agent sees it
- `ref` — brief is indexed but not injected; agent can look it up if needed

use `say` for critical rules and patterns. use `ref` for supplements, examples, and detailed references.

### 2. point the role at it

```ts
export const ROLE_EXAMPLE: Role = Role.build({
  slug: 'example',
  name: 'Example',
  purpose: 'do stuff',
  readme: { uri: `${__dirname}/readme.md` },
  boot: { uri: `${__dirname}/boot.yml` }, // points to boot.yml
  briefs: {
    dirs: [{ uri: __dirname + '/briefs' }],
  },
});
```

### 3. verify

after `npm run build` and `rhx init`, the repo actor's `boot.md` holds the role's briefs:

```
.agent/.actors/actor.via.repo=ambient/brain/.claude/boot.md
```

look for a `<readme path=".agent/repo=<repo>/role=<role>/readme.md">` block, then the role's
`<brief.say>` and `<brief.ref>` entries.

## .common mistakes

1. register an `onBoot` hook that runs `rhachet roles boot` — rhachet ≥ 1.49 refuses it at
   `repo introspect` (the build fails, exit 2). the boot renders without a hook; delete it
2. create boot.yml but forget the `boot` property — rhachet can't find boot.yml, so all briefs
   get said
3. put all briefs under `say` — bloats context; use `ref` for supplements

## .see also

- `src/domain.roles/architect/getArchitectRole.ts` — minimal example
- `src/domain.roles/mechanic/getMechanicRole.ts` — full example, with the role's other hooks
- `src/domain.roles/mechanic/boot.yml` — example boot.yml with say and ref sections

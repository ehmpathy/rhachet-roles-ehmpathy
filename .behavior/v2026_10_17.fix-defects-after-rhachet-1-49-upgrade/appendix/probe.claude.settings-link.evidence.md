# evidence: how a plain claude session treats the split-layout links

measured 2026-11-28, claude code v2.1.330, via `rhx probe.claude.settings-link`
(`.agent/repo=.this/role=any/skills/probe.claude.settings-link.sh`).

each run builds a fresh git repo in the split layout — `.claude -> .brain/.claude`, with
`settings.json -> settings.of.grove.json` and a real `settings.of.repo.json` that registers two
marker hooks (SessionStart, UserPromptSubmit: each `touch`es a marker file). the bare binary runs
with every `CLAUDE*` env var dropped, so it is a plain session, never an enrolled one.

## case 3 — a plain session loads the repo settings through the link

```
🐚 probe.claude.settings-link --what plain-session
   ├─ binary: /home/camper/.local/share/pnpm/claude
   ├─ with link
   │  ├─ exit: 0
   │  ├─ SessionStart hook: fired
   │  └─ UserPromptSubmit hook: fired
   ├─ without link (control)
   │  ├─ exit: 0
   │  ├─ SessionStart hook: absent
   │  └─ UserPromptSubmit hook: absent
   └─ verdict: a plain session loads repo settings through the link
```

the interactive runs show the same from claude's side: its trust dialog names the hooks as
"declared in .claude/settings.local.json" (both grant transcripts below).

## F4 — an always-allow grant cannot break the link

the probe drives an interactive session through a pty: accept trust, decline external imports,
prompt for `touch .probe.grant.target`, pick "Yes, and don't ask again for: touch *".

```
🐚 probe.claude.settings-link --what grant
   ├─ settings.local.json before: link -> settings.of.repo.json
   ├─ settings.local.json after: link -> settings.of.repo.json
   ├─ grant in settings.of.repo.json: no
   ├─ grant in settings.local.json: no
   ├─ save refused by claude: yes
   └─ verdict: claude REFUSES to save the grant through the link; the link stays, the grant is session-only

🐚 probe.claude.settings-link --what grant-nolink
   ├─ settings.local.json before: absent
   ├─ settings.local.json after: absent
   ├─ grant in settings.of.repo.json: no
   ├─ grant in settings.local.json: no
   ├─ save refused by claude: yes
   └─ verdict: even with no link, claude refuses the save (the linked .claude dir is the cause)
```

claude's own words, in both runs:

> Couldn't save this change to …/.claude/settings.local.json, so it may stop applying when
> settings change or Claude Code restarts.

transcripts: `probe.grant.link.transcript.txt`, `probe.grant.nolink.transcript.txt`.

## what it means

- the `settings.local.json` link does what the wisher asked: a plain session gets the repo's
  allows and hooks
- the link is safe against grants: no grant leaks into the tracked `settings.of.repo.json`, and no
  grant replaces the link
- separately, an always-allow grant never persists on the split layout — the linked `.claude`
  dir causes it, with or without the local link. that is rhachet's to look at; it rides the
  dispatch (`dispatch/v2026_11_28.rhachet.settings-local-link.md`)

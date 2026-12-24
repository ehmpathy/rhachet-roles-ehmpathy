# define.abstraction.level=_.example=positive.decoration-by-hook-on-every-tool-call

a zoom-in of `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration`: decoration by hook. a real case: the mechanic role's `onTool` hooks, from `getMechanicRole.ts` in this repo.

## .the declaration

```ts
hooks: {
  onBrain: {
    onTool: [
      {
        command: asHookCommand('pretooluse.forbid-terms.blocklist'),
        timeout: 'PT10S',
        filter: { what: 'Write|Edit', when: 'before' },
      },
      {
        command: asHookCommand('pretooluse.check-permissions'),
        timeout: 'PT10S',
        filter: { what: 'Bash', when: 'before' },
      },
    ],
  },
},
```

two entries. the first refuses a write that carries a banned term. the second refuses a shell command with no paved path. neither `Write` nor `Bash` was changed to make that true.

## .the frame, by its construct

| attribute · mechanism | in a tool hook |
|---|---|
| constraints | the host runs each hook whose filter fits, before or after the tool; a refusal stops the call; a timeout ends the hook |
| suppliables | `command` (the concern), `filter.what` (which subject), `filter.when` (before or after), `timeout` |
| instances | each entry in a role's `onTool` list |
| the subject decorated | every call of the tools the filter names |
| instantiation | by decoration, declared: an entry in a typed list, handed to the host |
| enforcement | structural: the type of an entry, by compilation; the host, by abstraction |
| registration | by enumeration: the `onTool` list. no call of a tool can skip it |

## .what it teaches

- **the subject is not touched, and need not know.** a wrapper returns a new operation, and the author must call that one. a hook leaves the tool as it was: no caller can reach the tool around the hook
- **one entry decorates a whole class of subject.** `what: 'Write|Edit'` covers every write, by every author, from then on. a concern that must never be skipped belongs in a hook, not in a wrapper each author must remember to apply
- **the concern is one file.** the term list changes in one command; every write is checked by the new list at once
- **decorations stack by a list.** each entry is its own concern; the host runs each. none knows of the others
- **the limit is on the page too.** each entry carries a `timeout`, since a hook with no cap could stall every tool call. a decoration that sits in front of every subject must fail in a known way

## .a hook vs a wrapper

| | a wrapper | a hook |
|---|---|---|
| the concern is attached | by a call around one operation | by an entry the host reads |
| the subject | a new one is returned | stays as it was |
| registration | none | by enumeration |
| who must act for it to apply | the author of each operation | no one, once declared |
| reach | one operation per call | every subject the filter names |

## .see also

- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=decoration` — the tactic, and its three constructs
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=declaration` — how a hook instance is made
- `define.abstraction.level=_.example=positive.decoration-by-wrapper-with-an-adapter-suppliable` — the wrapper peer

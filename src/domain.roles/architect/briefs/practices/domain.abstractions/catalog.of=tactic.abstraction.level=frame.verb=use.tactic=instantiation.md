# catalog.of=tactic.abstraction.level=frame.verb=use.tactic=instantiation

a member of `catalog.of=tactic.abstraction._`. level `frame`, verb `use`: take a frame as given.

## .the move

to use a frame, instantiate it: supply every required suppliable, add none, and use the instance as it arrives. the constraints are not yours to decide again.

```ts
export const ROLE_ARCHITECT: Role = Role.build({
  slug: 'architect',
  readme: { uri: `${__dirname}/readme.md` },
  boot: { uri: `${__dirname}/boot.yml` },
  briefs: { dirs: [{ uri: `${__dirname}/briefs` }] },
  skills: { dirs: [{ uri: `${__dirname}/skills` }], refs: [] },
});
```

the author supplied the suppliables of a role. they did not write how a role boots, and did not add a suppliable of their own.

## .why

- **the constraints stay kept.** every instance is the same where the frame says so; a reader who knows one knows that much of all
- **the frame can improve.** an instance that took the frame as given gains when the frame does. a fork does not
- **the work left is small.** what the author must think about is what goes in each suppliable

## .the failure it prevents

| failure | what it looks like |
|---|---|
| a forked instance | the constraints copied into one case and altered there |
| a suppliable of one's own | an instance that adds an input the frame never declared, read by code only that case has |
| work beside the frame | the same pattern, done by hand next to a frame that fits it |
| a partial instance | a required suppliable left empty, with the gap covered elsewhere |

## .the test

*does this instance change, skip, or add to a constraint?* yes → it is a fork. supply the suppliables as given; or, if the frame is wrong for a real case, change the frame for every instance.

## .the limit

a frame that does not fit a real case is the frame's defect, and the cure is at the frame: a new optional suppliable, or a declared way out. where callers fight a frame with flags and special cases, the frame is wrong: retire it and re-derive (`rule.prefer.wet-over-dry`, mechanic).

## .converges with the shape tactic `barrier`

| | `barrier` (level=shape) | `instantiation` (level=frame) |
|---|---|---|
| the move | call through the shape, never past it | take the frame as given, never fork it |
| what is left alone | what the shape hides | the constraints of the frame |
| the failure | a caller reads a field, or writes around the one write path | an instance alters or skips a constraint |

one definition at two levels: use the abstraction at the level it declares, and never look below.

## .relations

- `define.abstraction.level=frame._` — the construct of a frame; `.to use a frame`
- `catalog.of=tactic.abstraction.level=shape.kind=_.verb=use.tactic=barrier` — the shape peer
- `tactic=composition` — the other `use` tactic of a frame
- `rule.forbid.unframed-repeat-patterns` — work beside a frame that fits it

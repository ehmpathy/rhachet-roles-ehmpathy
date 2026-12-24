# rule.require.declared-owner-of-generated-output

## .what

every file a generator emits has one declared owner: the generator, or the author it was handed to. the file says which, and the generator's readme says which for all of its output.

| owner | the output is | changed by | kept to the frame by |
|---|---|---|---|
| the generator | read-only to a hand | the declaration or the template, then a fresh run | a fresh run in ci, compared to what is committed |
| the author, after a handover | theirs from the first commit | hand, as any code | review; the frame gave only the first cut |

## .why

- with an owner declared, a reader knows at once whether a file may be edited, and where a change belongs
- with none declared, a repo ends up with both: some outputs edited, some not, and no one can tell which
- the two owners need different enforcement. a generator-owned file can be checked by a machine; a handed-over file cannot. a frame that names no owner gets neither check

## .how

- **generator-owned**: a header in every emitted file that names the generator and the command that makes it, and says it is not edited by hand

  ```md
  <!-- generated:brains:head -->
  <!-- do NOT edit by hand. run `npm run fix:readme` to regenerate. -->
  ```

  read in the `rhachet-brains-anthropic` readme, around its table of brains.

- **handed over**: a line in the generator's readme that says so, as `sql-dao-generator` does: "the code is in your hands and ready to mod as needed". the output then carries no claim that it can be made again

- **one file, two owners**: mark the bounds, as the header above does with a head and a tail. what sits inside is the generator's; what sits outside is the author's

## .prefer the generator as owner

a generator-owned output keeps the frame for every instance; a handed-over output keeps it for one commit. hand over only where each instance is expected to diverge, and say why.

## .enforcement

- a generator whose output has no declared owner = **blocker**
- a generator-owned file with no header that names its generator and its command = **nitpick**
- a handover with no reason recorded = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `rule.forbid.hand-edits-to-generator-owned-output` — the forbid twin
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=generation` — the tactic

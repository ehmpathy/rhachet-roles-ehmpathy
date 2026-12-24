# rule.forbid.hand-edits-to-generator-owned-output

## .what

never edit by hand a file that a generator owns. change the declaration it was made from, or the template, and run the generator again.

and never emit a file with no declared owner: every generated file is owned by the generator, or handed over to its author, and says which (`rule.require.declared-owner-of-generated-output`).

## .why

- a hand edit to a generator-owned file is lost on the next run, or it makes the next run too costly to dare. either way the frame is gone for that instance
- the edit hides the real defect: the template does not fit a case. cured in the template, every instance gains; cured in one output, one does
- a reader cannot tell an edited output from a generated one, so every output must be read as if it were hand-written. the generation bought naught
- one owner per resource: a file two parties write has no one who keeps it right (`rule.forbid.multiple-writers-per-resource`, domain.events)

## .the smell

- a diff that touches a file under a generated path, with no change to its declaration or its template
- a comment in generated code: "manual fix", "do not regenerate"
- a generator no one dares to run
- a generated file with no header that says what made it and how to run it again

## .the test

*delete the file and run the generator. is what comes back the same?* yes → generator-owned, and in step. no → it was edited by hand, or handed over with no record.

## .the cure

1. revert the hand edit
2. find what the edit was for. a case the template lacks → add a suppliable to the declaration, or a declared way out in the template. a defect in the template → cure it there
3. run the generator; read the diff across every instance
4. add a check in ci: a fresh run, compared to what is committed, refuses a difference

## .what is not a break

- an edit to a file its generator handed over, where the handover is declared. that file is the author's
- an edit to the template or the declaration, with the output regenerated in the same change

## .enforcement

- a hand edit to a generator-owned file = **blocker**
- a generated file with no declared owner = **blocker**
- a generator-owned path with no check that a fresh run is the same = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `rule.require.declared-owner-of-generated-output` — the require twin
- `catalog.of=tactic.abstraction.level=frame.verb=set.tactic=generation` — the tactic
- `define.abstraction.level=frame._` — enforcement: a fresh run, compared, is operational, at devtime
- `rule.forbid.multiple-writers-per-resource` (domain.events) — one owner per resource

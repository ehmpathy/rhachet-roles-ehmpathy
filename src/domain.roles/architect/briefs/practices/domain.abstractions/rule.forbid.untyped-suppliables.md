# rule.forbid.untyped-suppliables

## .what

never declare a suppliable that takes aught. every suppliable has a name, takes a shape of one declared kind, and is required or optional. no `any`, no `unknown`, no free bag of options, no text where a closed set fits.

## .why

- a frame that does not know what it was handed must inspect it, and then it branches per instance (`rule.forbid.constraints-that-vary-by-instance`)
- the author of an instance learns what fits by trial, or by a read of the host
- the earliest enforcement is lost: a typed suppliable is refused by the compiler, an untyped one at run time, or never (`define.constraint.grain=enforcement`, domain.constraints)
- composition needs it: a suppliable can take any instance of another frame only where it declares that frame as its kind (`tactic=composition`)

## .the smell

- `options: Record<string, unknown>` on a declared object
- a host that asks `typeof`, or `'x' in supplied`, of what an instance supplied
- a doc that lists "supported values" for a field typed as text
- an instance that supplies a field the frame never declared, and the host reads it

## .the test

*does the compiler refuse a wrong value in this suppliable, as the author types?* yes → typed. no → the frame learns of it late, or not at all.

## .the cure

1. list what the real instances supply there
2. declare the kind: a domain object, a contract, a closed set, an instance of another frame
3. where two kinds are real, declare two suppliables, or a union with a named discriminant
4. remove each inspection from the host

## .what is not a break

- a suppliable typed by a generic, where the frame passes the value through and never reads it
- a boundary where the language has no types (yaml, json): declare the schema, and parse it on entry (`rule.require.parse-at-the-boundary`)

## .enforcement

- a suppliable typed `any`, `unknown`, or as an open bag, that the frame reads = **blocker**
- a host that inspects the kind of what an instance supplied = **blocker**
- free text where the real values are a closed set = **nitpick**

## .note

no found case is recorded beside this rule.

## .see also

- `define.abstraction.level=frame._` — a suppliable takes a shape of one declared kind
- `catalog.of=tactic.abstraction.level=frame.verb=use.tactic=composition` — a suppliable typed by another frame
- `rule.forbid.illegal-values-constructible` — the same care, for one construct

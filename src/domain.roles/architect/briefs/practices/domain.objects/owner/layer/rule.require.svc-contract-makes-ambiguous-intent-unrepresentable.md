# rule.require.svc-contract-makes-ambiguous-intent-unrepresentable

> **each svc shapes its contract so an ambiguous or redundant payload cannot be expressed.** the
> caller is forced to be explicit; the svc never has to judge, guess, or refuse what was meant.

| ⛔ a shape that admits ambiguity | ✅ a shape that forbids it |
|---|---|
| an optional field whose absence carries a sense | a required field, or a closed union whose members name each case |
| two fields that can say one choice two ways (e.g. a `reach` beside a list whose kinds also imply reach) | one field per choice; the rest derive inside the svc |
| a free string for a choice from a closed set | an enum |
| a union whose members overlap | a discriminated union, one tag per case |

the parse at the door enforces the shape, structurally: a payload outside the shape fails to parse,
coded, the same way every time. it is never a judgment about intent.

test: **can a caller write a payload that two readers would read two ways, and that still parses?**
yes → the shape admits ambiguity; close it.

why: a refusal catches ambiguity after a caller was allowed to send it; a shape removes the chance.
every caller, present and future, is forced explicit at the type, before a call is ever made.

blocker: a contract that admits a payload with two readings · one choice expressible by two fields
· a svc that guesses or judges intent in place of a closed shape.

⇒ root: `define.layer-ownership.app-gateway-svc` · `rule.forbid.illegal-values-constructible`
(architect)

---

written by human + beaver 🦫

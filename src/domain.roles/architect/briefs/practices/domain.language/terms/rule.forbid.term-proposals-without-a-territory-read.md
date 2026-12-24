# rule.forbid.term-proposals-without-a-territory-read

## severity: blocker

never propose a term before you have read the code that has the concept, the wisher's words
about it, and the ruled records — and cited what each says.

the forbid twin of `rule.require.terms-from-the-territory`.

## .the trigger

you are about to write a candidate word and have not yet opened the domain object, the fulcrum
inventory, and `domain.terms/` → stop and read them.

## .the order

1. the domain object(s) and their doc comments (`rhx git.repo.get lines --in <repo> --paths …`)
2. the wisher's verbatim words in the route
3. `.fulcrums/` and `domain.terms/` for a ruled name

## .measured

`JobLeadCost.predictedPrice` and `.realizedPrice`, F43's ruled `expectedPrice`, and the wisher's
"computed price" / "official price" all named the concept. none were cited before "list price" /
"agreed price" were offered.

## .enforcement

a term proposal with no citation of the code, the wisher, and the ruled records = **blocker**

---

written by human + beaver 🦫

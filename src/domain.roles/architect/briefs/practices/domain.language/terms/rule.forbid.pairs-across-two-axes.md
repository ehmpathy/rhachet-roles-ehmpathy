# rule.forbid.pairs-across-two-axes

## severity: blocker

a term pair names two values of **one** axis (`expected` / `detected`: before vs after the
outcome). never pair two words that sit on different axes.

## .the trigger

say the axis aloud: "these two differ in ___". if each word answers a different blank → it is not
a pair.

## .measured

"list price" answers *who posts it* (a source); "agreed price" answers *who consented* (a state).
two axes, offered as a pair.

## .enforcement

a proposed pair whose two words do not vary along one named axis = **blocker**

## .see also

`rule.prefer.symmetric-term-pairs` (ergonomist) · `rule.forbid.mixed-synonym-families` ·
`rule.require.classifications-name-their-discriminator` (the set-of-classes case of the same fault)

---

written by human + beaver 🦫

always used named arguments on inputs

they make it clear when you read what the arguments are used for

they also make it possible to reorder arguments without to break the contract (great for refactors, deprecations, renames, etc)

see also: `rule.require.purpose-named-inputs` — key each input by its purpose (`of`, `by`, `in`, `except`)


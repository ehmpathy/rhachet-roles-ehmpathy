# S17: common converger failures get rules; one case per example file

## .said
again, crossref zoomins should be crossreffed extension briefs, not shoehorned sections. feel free to pushback

[adapter vs converger] should have its own extension brief, just like the others

why not two separate example files? why do you continue to shoehorn? forbid shoehorned brief contents. and dispatch that rule upstream into the librarian too

no. dont do that. why would we shoehorn that in? [the as-built prod shape, inside the sms example]

sweet. lets generalize the defects and use these as examples of common failures. and add rules to forbid those common failures with crossrefs, since they're common hazards

and ensure both the positive and negative examples from these usecases are generalized into surfschool examples

## .settled
- a relation of two concepts is a crossref brief of its own, never a section of either
- one case per example file
- the shoehorn rule goes upstream to the librarian
- each of the three failures found in production is a general hazard, with a forbid rule, and a surf-school example of the failure and of its repair

## .landed
| artifact | where |
|---|---|
| crossref briefs | `src/domain.roles/architect/briefs/practices/domain.operations/convergence/define.converger.vs=grains.md` · `define.converger.vs=adapter.md` |
| examples, one case each | `convergence/catalog.of=tactic.converger._.example=positive.customer-via-get-then-set-with-exclusion.md` · `…example=negative.sms-via-own-record-with-no-exclusion.md` |
| three hazard rules | `convergence/rule.forbid.steps-before-their-record.md` · `rule.forbid.idempotency-keys-as-unique-keys.md` · `rule.forbid.refused-twin-creates-thrown-as-failures.md` |
| their examples | `convergence/rule.forbid.*.example=*.md` |
| the shoehorn rule | `.agent/repo=.this/role=any/briefs/rule.forbid.shoehorned-briefs.[rule].md` |
| the upstream task | ehmpathy/rhachet-roles-bhrain#909 |

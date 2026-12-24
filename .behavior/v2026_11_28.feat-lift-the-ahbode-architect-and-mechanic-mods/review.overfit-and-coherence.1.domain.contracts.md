# review: overfit and coherence, set 1 (`architect/domain.contracts`)

a read of every non-example brief in the cluster (49), and 3 of its 19 example files, by a peer reader. 21 findings. the reader ran while the boundary and guarantee briefs were under edit, so a few findings were already closed when it reported.

tests: A one-case generality · B playbook in a rule · C narrow table or list · D name narrower or wider than content · E wrong home · F example-bound text in a rule body · G incoherence.

## .closed

| # | test | the fault | the fix |
|---|---|---|---|
| 3 | G | the root-facts test could not pass an owner's named status, which the forbid twin allows | the require twin's test asks who owns the rule first; both bounds listed |
| 4 | G · D | four definitions of durable boundary; a test that disagreed with its own ladder | one definition and one test, in the boundary catalog; two structure rules repointed |
| 5 | C | the durable table left out two rules that carry the term in their names | both added |
| 14 | C | persistence absent from the breaks, ceremony, and limits rules | records beside consumers in each; limits scoped from "our own service" up |
| 19c | G | the thermal-bridge lesson counted six rules over a list of more | count removed |
| 1 | G | "release together" said of two services of ours; "external boundary" with no definition | external boundary defined once in the boundary catalog (across auth, or extra-org); both claims reworded: two services release apart, and every consumer can be listed and migrated. release does not set whether a translation is owed |
| 2 | G | a vendor's webhook "across auth" while `Sdk*` was "not its axis" | best guess, awaits the commander: what another party sends in under its own contract is `Sdk*`, and across auth; our call out has no side. the sdk member in `translation` does not say so yet |

## .open, a rewrite or a move

| # | test | the fault | proposed cure |
|---|---|---|---|
| 1 | G | "release together" is said of two services of ours in `translation`, while the release member puts them on their own severity. "external boundary" has no definition and three senses. the translation test names auth and control, and leaves out release, which the philosophy gives as the real reason | define "external boundary" once, or replace each use with the boundary meant; reword "release together"; add release to the translation test |
| 2 | G | a vendor's webhook is "across auth" in one brief, while `Sdk*` is "not its axis" in another. no brief says which prefix an inbound stream from another party carries | name the prefix, in the sdk member |
| 6 | D · G | three rule names are scoped by structure, which the cluster's own rule forbids. `hermetic-subdomains` demands a written proof where `unproven-contract-surface` says the code is the proof | rename by boundary; align the two enforcement lists |
| 7 | G · A | three "should it cross" tests, not reconciled: the proof, the commitment, the whether-question | merge hermetic into unproven; say which test comes first |
| 8 | D · A | the handoff rule claims "only commitments cross", and its procedure fits a resource handoff alone. "component boundary" is undefined | split: the resource case remains; the wide claim moves up |
| 9 | E · G | two rules in `translation` answer "are these one entity?", not "whose terms". they repeat each other, on one invented scenario | move to `domain.objects/shape`, beside the two-lifecycles rule |
| 13 | A · B | the two auth rules assume one gateway and the prefix scheme in their bodies; field names of one case sit in the rule | general rule in the body; the gateway and the prefixes in the namespace members or an example |
| 15 | A · B · F | two rules drawn from the insulation analogy carry a recipe ("over the last quarter") and an analogy as if fact | demote the recipe to an example |
| 16 | A · F | case text in two structure rule bodies; "would a second consumer ever call this" conflicts with "add late; no consumer who is not here yet" | cases to example files; reconcile the two tests |
| 17 | G | "flag" names a derived fact in one rule and a switch of behavior in three philosophy briefs; the boolean rule's reason does not reach a switch | scope the boolean rule to a boolean that answers a fact; a switch is its own matter |
| 19 | A · C | one design review is the evidence for a general law in the composable philosophy; the insulate philosophy gives `boundary` and `translation` no job | demote the review to an example; add the two to the cluster's own account |
| 20 | E | the namespace catalog and the mislabel rule answer "which side", not "whose terms"; two tests for the `Svc*` prefix; one rule body is a postmortem of one review | cross-link or move; one test per prefix |

## .open, a word list

| # | the word | its senses |
|---|---|---|
| 10 | leak | a concept that crosses with no proof · a direction (out, in) · an observable no one declared · a disclosed field · a limit passed through |
| 11 | inbound · outbound | who consumes the contract, in `translation` · which way traffic runs, in `boundary` |
| 12 | publisher · producer · owner · giver, and consumer · reader · peer · receiver | owner alone has three senses: of a fact, of a rule, and a payload field |
| 18 | ways · leak directions · grains | three sets that differ between the philosophy, the audit how-to, and the example catalog |

## .a stance, not a fault

| # | note |
|---|---|
| 21 | twelve rules say "no found case is recorded". most are principles whose logic stands: not validated, and not overfit |

## .not read

16 example files were judged by the rule beside them, unread.

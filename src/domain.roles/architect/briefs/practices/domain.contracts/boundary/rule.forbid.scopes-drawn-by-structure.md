# rule.forbid.scopes-drawn-by-structure

## .what

never scope a rule, a duty, or a design decision by how code is arranged: a folder, a layer, a subdomain, a repo, "a service". scope it by the boundary whose cost it answers to: release, control, or auth (`catalog.of=contract-boundary._`).

```
👎 a written proof is owed across a subdomain
👍 a written proof is owed from the severity "our own app" up        # release
👎 no copy of another service's data
👍 no copy of an intra-org owner's data; a mirror of an extra-org one # control
👎 validate inputs in the contract layer
👍 verify every input that crosses the auth boundary, once            # auth
```

## .why

- structure says where code sits. it does not say who must move when a contract changes, who can repair a failure, or who has been authenticated. the cost comes from those
- two subdomains in one repo and two repos of two parties are both "a boundary" by structure, and owe opposite duties
- a scope drawn by structure is argued again each time the structure is rearranged
- a named boundary already has its duties listed in one place; a scope that names it inherits them, and a reader knows where to look

## .the smell

- "across modules", "between layers", "outside this folder" as the trigger of a duty
- a rule that reads right for one arrangement of code, and wrong after a move of a directory
- two rules that disagree, each scoped by a structural word, with no boundary named in either
- "it depends on the service" in a review

## .the test

*move the code to another folder, repo, or deploy unit, and change no consumer. does the duty change?* no → it was never about structure; name the boundary it answers to. yes, and only because the two sides now release apart → it is the release boundary; say so.

## .the cure

1. ask what cost the scope guards against: a consumer we cannot migrate, a failure we cannot repair, a caller we have not verified
2. name the boundary that carries that cost
3. for the release boundary, name the severity from which the duty applies
4. replace the structural word with the boundary

## .what is not a break

- a rule about structure itself: where a file is placed, how a directory is named (`rule.require.directory.by-primary-noun`, repo.structure)
- a structural word used as an example of a boundary already named: "the same release: a file's export"

## .enforcement

- a rule or a design duty scoped by a folder, a layer, a subdomain, or a service, with no boundary named = **blocker**
- two briefs reconciled by a new structural line, where a named boundary already decides the case = **blocker**

## .note

a found case, 2026-12-14, in this role's own briefs: the proof that a concept must be exposed was first scoped "inside one subdomain" against "across a subdomain, a service, or a repo". the release boundary already decided it, and was named in three briefs at hand.

## .see also

- `catalog.of=contract-boundary._` — the three boundaries, and what each decides
- `catalog.of=contract-boundary.kind=release` — the severities
- `rule.require.solve-at-cause` — the same stance: answer to the cause, not to its surface

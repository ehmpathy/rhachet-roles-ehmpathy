# F21 — a third-party patch seals with no upstream; ours still owes one

## .the fork

the seal must tag only our own orgs. a patch of a third-party package then has no upstream it may name.

- **A. `--upstream` stays required for a package whose repo is in a home org; a third party seals
  with none, and its note records `none` and why**
- **B. `--upstream` stays required always; a third-party patch names a tracker issue in our own org**
- **C. `--upstream` becomes optional everywhere**

## .taken: A

A keeps the retire signal where an upstream fix can land (our own repos) and asks naught a crew
cannot give for a third party. B makes every third-party patch file a stub issue in our org. C loses
the upstream for our own packages, where it matters most. an upstream in our own org stays legal
for a third party too, so B's tracker is still open to a crew that wants one.

ours = a home org: one cloned under `~/git/<org>/` (`GIT_REPO_ROOT` overrides `~/git`), the same
record the dispatcher reads (rhachet-roles-bhuild#488). a lone repo at `~/git/<name>` is no org. a
package.json `repository` with no github org reads as a third party.

## .rework

clean: B is one required-check moved back above the org gate; C is one check removed.

## .confidence: 85%, and why it is not higher

the reviewer may want a third-party patch to carry a tracker of ours (B). bhuild#488 pushes back
with a `--why` override; this seal refuses flat, as #488 allows a stricter caller to.

## .where

`src/domain.roles/mechanic/skills/git.package.patch/git.package.patch.set.seal.sh` (gate 7.1) ·
`git.package.patch.operations.sh` (`is_home_org`, `as_github_org_of_*`)

## .verdict

open — for the fulcrum council.

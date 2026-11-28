# seed S4 — tag an upstream only in an org the git token is a member of

## .said

> we should only tag upstreams if its from one of the orgs that we have access to with our git token, as a member.
>
> i dont want us to pollute third parties. only our own. knawmean?

## .settled

- an upstream link is tagged only in an org the git token is an active member of
- a third party's tracker is never tagged, so no crew files an issue there to earn a link
- membership is read from the token itself, never from a list a crew could widen by hand

## .landed

- `src/domain.roles/mechanic/skills/git.package.patch/git.package.patch.set.seal.sh`
- `src/domain.roles/mechanic/skills/git.package.patch/git.package.patch.operations.sh`
- `src/domain.roles/mechanic/briefs/practices/work.flow/tools/howto.git-package-patch.[lesson].md`

# rule.require.say-catalog-per-concept-cluster

## .what

every concept cluster of a role boots at least one catalog as `say`. the catalog names each concept in the cluster and where to read it, so an enrolled clone can discover all of it by steps, even when most of the cluster does not fit in the boot.

a cluster = one directory of briefs that share a subject (`domain.contracts`, `domain.objects/owner`, `domain.operations/convergence`).

knowledge is never blanket-hidden from an enrolled role. a brief may sit under `not:`; its name and its cue may not.

## .why

- a clone cannot reach for a rule it does not know exists. a brief under `not:` with no `say` entry that names it is, in effect, deleted for that clone
- a `ref` entry costs a path line and tells the clone a file exists, never what is inside or when to open it
- a boot budget limits how much is read up front. it is no licence to drop the index: the index is the cheapest way to keep the rest reachable
- discovery by steps (catalog → brief → its demo) spends tokens only on what the task at hand needs

## .the test

*for each brief of this role, is there a `say` entry at boot that names it, or names the catalog that names it, with a cue for when to read it?* any brief that fails is hidden.

## .how

1. list the role's concept clusters
2. give each cluster one catalog: an index line per brief, each with a few words on its concept or its cue
3. boot that catalog as `say`. condense it to a `.min` twin where the budget is tight
4. a cluster too large for one catalog gets a root catalog at `say` that names its sub-catalogs; those may be `ref`
5. when a brief is added, moved, or renamed, its catalog line changes in the same commit

one catalog may serve several small clusters, as long as each cluster has its own headed section with a read-when cue.

## .enforcement

- a concept cluster with no catalog at `say` = **blocker**
- a brief under `not:` or `ref` that no `say` catalog names, directly or through a sub-catalog = **blocker**
- a catalog line that is a bare path, with no concept or cue = **nitpick**
- the budget cited as the reason a cluster has no catalog = **blocker**; raise the budget or condense

## .see also

- `rule.require.forbid-pole-on-boot-choice.[rule]` — which pole of a pair boots as `say`
- `howto.check-role-costs.[lesson]` — measure a boot before and after
- `src/domain.roles/boot.budget.integration.test.ts` — the per-role budget clamp

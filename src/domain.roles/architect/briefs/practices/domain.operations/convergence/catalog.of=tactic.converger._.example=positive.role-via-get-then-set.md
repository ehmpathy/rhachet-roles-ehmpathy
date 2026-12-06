# catalog.of=tactic.converger._.example=positive.role-via-get-then-set

a composition from `catalog.of=tactic.converger._` · composition: get then set · the supplier tracks the entity: it takes steps, and lets us read by a unique key · tactics: `adopt-unique-key` · `get-from-supplier`; the supplier enforces the unique key, so no exclusion is borrowed · grain: communicator.

## .keeps

a remote resource (a role, a customer, a bucket) equals its declaration, however many times the declaration is driven.

## .the move

the supplier is the record, so the converger keeps none of its own. in one call: read the supplier by the unique key, then pick the step from what the read found.

1. read by the unique key
2. found, and a findsert: the end is reached
3. found, and an upsert: issue only the steps that close the difference
4. absent: create
5. read again, and return what the supplier has

the caller says `set({ findsert })` or `set({ upsert })`: an end. `create` vs `update` is never the caller's choice.

## .the shape

source: `ehmpathy/declastruct-aws`, `src/domain.operations/iamRole/setIamRole.ts`, condensed, with a surf-school role.

```ts
class DeclaredAwsIamRole extends DomainEntity<DeclaredAwsIamRole> {
  public static unique = ['name'] as const;   // e.g. `surfschool-www-prod`
}

export const setIamRole = async (
  input: PickOne<{ findsert: DeclaredAwsIamRole; upsert: DeclaredAwsIamRole }>,
  context: ContextAwsApi,
) => {
  const roleDesired = input.findsert ?? input.upsert;

  // read the supplier by the unique key
  const before = await getIamRole({ by: { unique: { name: roleDesired.name } } }, context);

  // router: found, and a findsert: the end is reached
  if (before && input.findsert) return before;

  // router: found, and an upsert: the steps are the differences, each computed against `before`
  if (before) {
    if (roleDesired.description !== before.description) await iam.send(new UpdateRoleCommand(…));
    await iam.send(new UpdateAssumeRolePolicyCommand(…));
    await setIamRoleTags({ before: before.tags, desired: roleDesired.tags }, context); // untag the surplus, tag the changed
    return getIamRoleOrThrow({ by: { unique: { name: roleDesired.name } } }, context);
  }

  // absent: the step is a create; then wait until the supplier can read it
  await iam.send(new CreateRoleCommand(…));
  await waitUntilRoleExists({ client: iam, maxWaitTime: 60 }, { RoleName: roleDesired.name });
  return getIamRoleOrThrow({ by: { unique: { name: roleDesired.name } } }, context);
};
```

## .the rules inside it

- **one read, then the steps, in one call.** the difference is never returned, saved, or queued (`rule.forbid.imperative-escalations`)
- **the unique key is declared on the domain object** (`static unique`), and the read is by that key alone
- **a primary key that disagrees with the unique key is an accident.** guard it, and fail loud
- **return what the supplier has**, from a read after the write, never what was asked for
- **more than one found by the unique key is an accident.** fail loud; never pick the first

## .the hazards left

| hazard | structural cure |
|---|---|
| two calls at once both find none | where the supplier keeps the unique key itself, it refuses the twin create: read again. where it does not: `.example=positive.customer-via-get-then-set-with-exclusion` |
| the supplier reads its own writes late | wait until the read sees the resource, before any caller leans on it |

## .the failure it prevents

a caller reads a resource in one operation, decides `create`, and hands that step to another. by the time the step runs, a peer made the resource: the create fails, or makes a twin.

## .see also

- `catalog.of=tactic.converger._` — the catalog, and the hazards per composition
- `.example=positive.customer-via-get-then-set-with-exclusion` — the same composition, where the supplier keeps no unique key of its own
- `rule.prefer.declastruct` (mechanic) — this composition, as a package shape

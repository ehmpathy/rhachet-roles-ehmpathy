# rule.forbid.refused-twin-creates-thrown-as-failures.example=negative.role-create-refused-under-two-calls

an example of `rule.forbid.refused-twin-creates-thrown-as-failures`. drawn from a declastruct wrapper of a cloud identity api, retold in a surf school.

## .the shape found

```ts
const before = await getIamRole({ by: { unique: { name: roleDesired.name } } }, context);
if (before && input.findsert) return before;

// 👎 absent at the read; the create has no catch
await iam.send(new CreateRoleCommand({ RoleName: roleDesired.name, … }));
return getIamRoleOrThrow({ by: { unique: { name: roleDesired.name } } }, context);
```

the cloud enforces one role per name: a second create by that name is refused.

## .how it breaks

1. two deploys of the surf school's www service start at once. each declares `findsert` of the role `surfschool-www-prod`
2. both read by name, and both find none
3. both send the create. one lands. the cloud refuses the other: the name is taken
4. the refused deploy throws, and fails. the role it asked for exists, exactly as declared

the cloud did its part: one role. the converger turned that into a failure.

## .see also

- `rule.forbid.refused-twin-creates-thrown-as-failures` — the rule
- `rule.forbid.refused-twin-creates-thrown-as-failures.example=positive.role-create-refused-read-as-found` — the repair
- `catalog.of=tactic.converger._.example=positive.role-via-get-then-set` — the composition

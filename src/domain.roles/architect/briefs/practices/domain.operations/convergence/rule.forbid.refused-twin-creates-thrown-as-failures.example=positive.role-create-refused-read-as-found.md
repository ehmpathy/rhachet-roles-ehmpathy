# rule.forbid.refused-twin-creates-thrown-as-failures.example=positive.role-create-refused-read-as-found

an example of `rule.forbid.refused-twin-creates-thrown-as-failures`, kept. a surf school's www service declares its cloud role; two deploys start at once.

## .the shape

```ts
const before = await getIamRole({ by: { unique: { name: roleDesired.name } } }, context);
if (before && input.findsert) return before;

// absent at the read: create. the refusal "already exists" says "it is there"
const created = await iam.send(new CreateRoleCommand({ RoleName: roleDesired.name, … })).catch((error) => {
  if (isEntityAlreadyExistsError(error)) return null; // only this error; every other is thrown
  throw error;
});

// read again, and go on as found
const roleNow = await getIamRoleOrThrow({ by: { unique: { name: roleDesired.name } } }, context);
if (created === null && input.upsert) return setIamRole({ upsert: roleDesired }, context); // found by the other road: close any difference
return roleNow;
```

## .what happens under two calls

1. both deploys declare `findsert` of the role `surfschool-www-prod`
2. both read by name, and both find none
3. both send the create. one lands. the cloud refuses the other: the name is taken
4. the refused call catches that one error, reads again, and returns the role the other call made

both deploys go on. the declared end is true for both.

- a findsert that loses the race returns the role found
- an upsert that loses it runs once more, finds the role, and closes the difference
- any other error from the create is thrown as it came

## .see also

- `rule.forbid.refused-twin-creates-thrown-as-failures` — the rule
- `rule.forbid.refused-twin-creates-thrown-as-failures.example=negative.role-create-refused-under-two-calls` — the same case, with the refusal thrown

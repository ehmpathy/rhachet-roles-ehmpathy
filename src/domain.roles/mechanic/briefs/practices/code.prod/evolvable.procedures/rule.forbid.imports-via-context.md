# rule.forbid.imports-via-context

never thread through `context` what a plain import can name. `context` carries only what is scoped to the call trail, or what the caller chooses.

test: **could two call trails, in one process, rightly carry two of it?** yes → `context`. no, we alone declare it and there is one → `import`.

| it is | scope | reach it by |
|---|---|---|
| `database` (its connection, its open transaction, and what else a dao needs of it) · `log` · a trace id · the actor's auth | the call trail | `context` |
| a supplier adapter the caller picks (a declastruct provider, an sdk client with its credentials, a cache) | the call trail | `context` |
| a dao · a domain operation · a transformer · a domain object | the repo: we alone declare it, and there is one | `import` |

```ts
import { daoSms } from '@src/access/daos/daoSms';

export const genSmsSent = async (
  input: { exid: string; to: string; text: string },
  context: { database: DatabaseContext; sdkSms: SdkSms; log: LogMethods },
) => {
  const sms = await daoSms.findsert({ sms: new Sms({ ...input, supplierRef: null }) }, context);
  // …
};
```

👎 `context: { daoSms: DaoSms }` · `context.daoSms.findsert(…)` · `context.getCustomer(…)`

why: a dao in `context` adds a parameter to every operation above it, and names a choice no caller has. the choice a caller does have (which database, which transaction) already rides in `context.database`, which the dao reads. name it `database`, never `dbConnection`: the context of a database grows past its connection. an import shows the wire where it is used.

tests: an operation that calls a dao crosses a remote boundary, so it is an integration test with the real dao. a fake belongs at the supplier adapter in `context`.

enforcement: a dao, domain operation, or transformer passed through `context` = blocker; a context type that lists one = blocker

see also: `rule.require.dependency-injection` (what does go through `context`) · `rule.require.input-context-pattern`

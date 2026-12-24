# rule.forbid.names-bent-to-fit-a-grant.example=svc-role-with-no-service

one occurrence of `rule.forbid.names-bent-to-fit-a-grant`. source: task
ehmpathy/rhachet-roles-ehmpathy#1673.

## .what happened

- ahbode/app-hometools-native#116 named the www publish role `svc-app-hometools-native-www-<env>`
- no service stands behind it. `svc-` is there because ci may create roles only under `role/svc-*`
  (ahbode/infrastructure `provision/aws.auth/resources.common.ts:180-199`, sid
  `ServiceRoleManagement`)
- the reviewer asked: "why svc prefix? is there really an svc associated?" the honest answer was no

## .the bent word

`svc`. the domain has an app that publishes a www bundle; it has no service by that name.

## .the true name, and the cure

- the true name: `app-hometools-native-www-<env>`
- the cure: a grant for `role/app-*` in ahbode/infrastructure

## .the cost

a reviewer stopped to ask what the name claimed. every later reader of the role, its policy, and
its alarms would have asked the same, or assumed a service that does not exist.

## .see also

- `rule.forbid.names-bent-to-fit-a-grant` — the rule this demonstrates

# catalog.of=tactic.converger.facet=identity.enforcer=converger.tactic=assign-exid

a member of `catalog.of=tactic.converger._`. facet `identity`: what names the resource, so a second apply knows it. enforcer `converger`: we keep the name. the peer of `tactic=adopt-unique-key`.

## .the move

the caller assigns an exid for the act, built from the domain's natural identity, before it calls. the exid is a unique key on a domain object of ours, so our storage keeps one record per act.

```ts
await genSmsSent({ exid: `lesson-confirmation:${lesson.uuid}`, to, text }, context);
```

## .why

the supplier tracks the act as an event, and keeps no name for it that we can read by. a key in our own storage lasts as long as the record, and every caller, retry, and replay lands on it.

## .in our tools

- `Sms`: `static unique = ['exid']`
- the exid names the act in domain words (`lesson-confirmation:<lesson>`), so the same intent is the same exid a week later

## .the failure it prevents

a random id minted per call: a retry mints a second one, and the surfer gets two texts. and one exid reused for other content: guard it, and fail loud with the exid, never the content.

## .relations

- `tactic=set-own-record` — the record this key names
- `tactic=exclude-via-record-status` — the exclusion on the same domain object
- `pattern=supplied-exid` (domain.transactions) — the move at the write, with its source

# tldr

## severity: blocker

name a resource for what it is. when a permission grant allows only a name that misstates the
resource, fix the grant and keep the true name.

a word that sits in a name only because a policy demanded it is a lie every reader pays to decode.
the name outlives the grant: a grant change is one small pull upstream; a bent name costs each
reader, forever.

---
---
---

# deets

## .what

a **bent name** carries a word the domain lacks, there only so the name fits what a grant allows:
a prefix an iam policy requires, a path a deploy role may write, a tag a quota rule exempts.

the grant is the constraint; the name is the artifact that outlives it. solve at the cause
(`rule.require.solve-at-cause`): a constraint you hit is fixed where it lives, never routed around
in an artifact that outlives it.

## .why

- **the name lies** — a reader takes each word as a fact about the resource, and acts on it
- **the lie spreads** — the name lands in policies, dashboards, alarms, and runbooks; a rename later
  costs every one of them
- **the grant stays wrong** — a bent name hides that the grant is too narrow, so the next resource
  bends too
- **cost is lopsided** — one grant request, once, against a decode by every reader, forever

## .the test

> **does this name contain a word the domain lacks, there only because a grant demanded it?**

- no → the name stands
- yes → request the grant upstream, and use the true name
- until the grant lands → wait, or ship the bent name with a dated dream to rename it. never the
  bent name as the silent default

## .examples

the examples come from a surf school (`define.experience._.demo.surf-school`, behaver).

### 👎 bad

```
svc-surfschool-www-prod      # no service stands behind it; ci may create roles only under role/svc-*
```

### 👍 good

```
surfschool-www-prod          # the true name; the grant gains role/surfschool-*
```

### 👍 good, until the grant lands

```
svc-surfschool-www-prod      # bent, on record: the grant request is open, and a dated dream names the rename
```

the measured case: `rule.forbid.names-bent-to-fit-a-grant.example=svc-role-with-no-service.md`.

## .enforcement

- a bent name with no grant request and no rename dream = **blocker**
- a bent name on record, its grant request open and its rename dream dated = not a violation
- a grant request refused upstream, the bent name kept with the refusal cited = not a violation

## .see also

- `rule.require.solve-at-cause` — the parent: fix the constraint where it lives
- `rule.forbid.ungrounded-words-in-names` — a word the domain lacks, the general case
- `rule.forbid.unverified-facts-in-names` — a name asserts facts; each must be true
- `rule.forbid.workarounds` (driver) — a change to an input that quiets a failure while its cause stands
- `rule.always.catch-dreams-for-followups` (driver) — the dated dream a bent name owes

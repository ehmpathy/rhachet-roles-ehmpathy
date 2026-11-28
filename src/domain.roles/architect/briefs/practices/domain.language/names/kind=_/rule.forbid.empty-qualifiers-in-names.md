# tldr

## severity: blocker

a qualifier earns its place only if it tells apart two values that coexist in our domain. delete
it; if the name still picks out the same set, it was empty. vendor words stay at the vendor
boundary.

---
---
---

# deets

## .what

two sources of empty qualifiers:

- **vendor leak** — a word from the api we call, carried into our domain. google calls the
  manager's child accounts "managed"; to us, every account we touch is one, so `Managed` tells
  naught apart. the vendor client keeps its word (`listManagedAccounts`); our domain names drop it
- **invention** — a word that sounds precise and is in no glossary (`Pooled`)

## .why

- an empty qualifier implies a contrast that does not exist. a reader looks for the unmanaged
  accounts and finds none
- it lengthens every name and every line that cites it, for zero information
- an invented qualifier is also an ungrounded word (`rule.forbid.ungrounded-words-in-names`)

## .the test

delete the qualifier. same set? → it was empty, keep it deleted. a different set → name the
contrast it draws, and ground it.

## .examples

### 👎 bad

```
getAllManagedAccounts          # every account we touch is managed
pooled accounts                # in no glossary
```

### 👍 good

```
getAllAccounts
listManagedAccounts            # the google-ads client: vendor code, vendor word, left as is
```

## .enforcement

- a qualifier that fails the delete test = **blocker**
- a vendor word carried past the vendor client into a domain name = **blocker**

## .citations

> "what is "Pooled" ? also not agreed terminology. why even say ManagedAccounts instead of just Accounts?"

source: the wisher, 2026-10-22, gads route (F39)

## .see also

- `rule.forbid.ungrounded-words-in-names` — invented qualifiers are ungrounded words
- `rule.require.names-qualified-to-the-ecosystem` — the opposite failure: too few qualifiers.
  the two agree: an ecosystem prefix passes the delete test only where another product shares the
  name's readers. read cold across the ecosystem, `ProtoolsLeadgen…` picks out a narrower set than
  the bare noun, so it is not empty; inside a single-product repo it would be

---

written by human + beaver 🦫
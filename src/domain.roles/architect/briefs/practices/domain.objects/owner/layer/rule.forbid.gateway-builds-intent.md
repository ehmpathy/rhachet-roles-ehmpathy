# rule.forbid.gateway-builds-intent

> **the gateway casts, never builds.** a cast reshapes what the caller sent; a build makes what no caller sent.

| ⛔ forbidden | ✅ instead |
|---|---|
| derive an id, a claim, a marker | the svc derives it |
| compose a svc's record from the caller's fields | the caller sends its intent; the svc builds its record |
| enforce a business rule (a cap, an offer) | the svc |
| repair an ambiguous or redundant payload | the app eliminates it; the svc contract makes it inexpressible |

test: **could this output be rebuilt from the caller's payload by a rename alone?** yes → a cast · no → a build; move it to the svc.

why: a gateway that builds records puts control outside the svc that owns the data, so the svc can no longer guarantee its own ids, claims, and refusals.

blocker: a gateway that builds intent or a record · a gateway that repairs a caller's payload.

⇒ root: `define.layer-ownership.app-gateway-svc`

---

written by human + beaver 🦫

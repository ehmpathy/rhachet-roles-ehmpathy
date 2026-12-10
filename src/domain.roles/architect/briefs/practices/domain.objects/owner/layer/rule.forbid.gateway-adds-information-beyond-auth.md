# rule.forbid.gateway-adds-information-beyond-auth

> **the only information the gateway may add to a call derives from auth.**

| ✅ allowed | ⛔ forbidden |
|---|---|
| `owner` / `from`, resolved from the token | a timestamp on a fact (`occurredAt` comes from the app, `observedAt` from the svc) |
| a signature verdict on a relayed webhook | a value read from config or another svc and stamped onto the payload |

test, per field the gateway adds: **did auth yield it?** no → move it to the layer that knows it first.

why: a gateway field that auth did not yield is a fact with no witness. a gateway timestamp is neither the moment the actor acted nor the moment the svc detected it.

blocker: a gateway field that auth did not yield · a gateway timestamp on a fact.

⇒ root: `define.layer-ownership.app-gateway-svc` · `rule.prefer.occurred-observed` (mechanic)

---

written by human + beaver 🦫

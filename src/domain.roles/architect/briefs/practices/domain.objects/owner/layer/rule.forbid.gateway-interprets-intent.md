# rule.forbid.gateway-interprets-intent

> **the gateway never decides what a caller meant. not in any case.**

| ⛔ forbidden | ✅ instead |
|---|---|
| decode a choice from the shape of a payload (e.g. reach from recipient kinds) | the app sends the choice, unambiguous |
| pick a default for a field the caller left out | the svc contract makes the field required, so the app must send it |
| read an outside party's event and decide what it means | the svc that receives it interprets it (`rule.require.svc-interprets-where-no-app-stands`) |

test: **does this gateway line answer "what did they mean?"** yes → it interprets; move it to the app, or to the svc where no app stands.

why: the interpreter is the layer nearest the actor. the app is; the gateway never is. an interpretation in the gateway is a guess one hop away from the actor, with a second owner of the intent.

blocker: a gateway that interprets a payload.

⇒ root: `define.layer-ownership.app-gateway-svc`

---

written by human + beaver 🦫

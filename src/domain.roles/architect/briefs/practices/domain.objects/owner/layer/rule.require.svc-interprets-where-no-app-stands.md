# rule.require.svc-interprets-where-no-app-stands

> **where no app of ours stands between the actor and the svc, the svc dons the interpreter's role too.** it stays the controller; it interprets only because no app exists at that point to own it.

the case: a direct webhook event (a payment provider, a phone carrier, a vendor) arrives in the outside party's shape. the svc that receives it parses that shape into its own intent and facts at its door. the outside party's report is `occurredAt`; the svc's detection is `observedAt`.

interpretation moves to the svc, never to the gateway. a gateway that relays such an event still does auth + orchestration only: it checks the signature, casts, and relays.

test: **is there an app of ours between this actor and this svc?** yes → the app interprets · no → the svc interprets, at its door. the gateway, never.

blocker: an outside event interpreted in the gateway · an outside event accepted unparsed by the svc.

⇒ root: `define.layer-ownership.app-gateway-svc` · `rule.forbid.gateway-interprets-intent`

---

written by human + beaver 🦫

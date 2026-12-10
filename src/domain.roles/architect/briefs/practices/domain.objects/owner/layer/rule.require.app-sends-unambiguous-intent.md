# rule.require.app-sends-unambiguous-intent

> **the app interprets the actor and sends one unambiguous, non-redundant payload.** ambiguous intent and redundant intent are app defects; no layer downstream repairs them.

| the app owns | never |
|---|---|
| the actor's choice, as a closed value (e.g. reach = save · broadcast · directory) | a choice left for a downstream layer to decode from shape |
| the idempotency key of the act | a svc record shape |
| `occurredAt`, when the actor acted | a derived id |

the app may pre-check a svc rule for the interface (disable a button, flag a format). the svc stays the authority on every rule, and its contract shape already makes ambiguous intent inexpressible.

each caller is its own interpreter: every app that sends the act sends the same unambiguous shape.

test: **could two readers of this payload disagree on what the actor chose?** yes → ambiguous · **does one choice appear twice?** yes → redundant. either → fix the app.

blocker: a payload whose intent must be decoded downstream · a choice sent twice in two shapes · an app check treated as the authority.

⇒ root: `define.layer-ownership.app-gateway-svc`

---

written by human + beaver 🦫

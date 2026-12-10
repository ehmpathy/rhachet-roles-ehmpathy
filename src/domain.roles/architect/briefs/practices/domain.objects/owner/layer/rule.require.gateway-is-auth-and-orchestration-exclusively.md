# rule.require.gateway-is-auth-and-orchestration-exclusively

> **the gateway's role is auth + orchestration, and no other.**

| it may | what it is |
|---|---|
| derive who the caller is (token to `owner` / `from`) | auth |
| route a call to its svc; order the svc calls of one act | orchestration: order, never content |
| reshape what the caller sent, lossless (rename a field, wrap an envelope, cast an error code to `details.code`) | a cast, which adds no information |

test, per line of gateway code: **is it auth, orchestration, or a lossless cast?** none of the three → it belongs to the app or to a svc; move it.

why: a gateway that takes on a third job becomes a second owner of that job, and two owners drift.

blocker: gateway code that is neither auth, orchestration, nor a lossless cast.

⇒ root: `define.layer-ownership.app-gateway-svc` · peers: `rule.forbid.gateway-interprets-intent` · `rule.forbid.gateway-builds-intent` · `rule.forbid.gateway-adds-information-beyond-auth`

---

written by human + beaver 🦫

# S12: translate via unique keys and refs, in our own operations

## .said
i like all of this by the way. except i dont like the confirmation sms positive example. shouldnt the isNew send idempotencyKey have been resolved via structural idempotency already? no need for that imperative idempotency there?

lets demonstrate the scenario where we assume the vendor offers no key or its key expires

thats the typical path. and conforms to the imperative edges, declarative cores.

we must demonstrate how our own communicators can leverage dobj storage to make it dedupable via unique keys. i.e., the text message, like [a production notifications service], has a unique key in our system and a nullable key of the vendors unique identifier.

why would sdkSms findsert? that has nothing to do with how we actually write these

sdkSms never has dao operations

instead, we create orchestrators that tie together our own dao findsert and use operational.routers to say if(message.senderRef) -> return message ; else, sdk.sendMessage, upsert, return message. knawmean? and we do these in operations which do the declarative -> imperative translation.

this is an important pattern that we need to document, for how to create this declarative -> imperative translation

which we should zoomin on especially

and do you see how this is structural idempotency via unique keys and refs?

it either exists or it doesnt. if exists, then no need to repeat the imperative operation. if it doesnt, then do the imperative. and the only hazard becomes concurrency + race conditions, which are structurally eliminatable too

ok, look up the [marketplace service] implementation via the declastruct-stripe endpoint for one zoomin case extension of how to do the declarative->imperative translation. and look at the [notifications service] implementation for the twilio endpoints for another good example.

and then look at one example from declastruct-aws too

and lets capture three examples that dont dox us. knawmean?

and why did we move to edge operation instead of leaf operation?

we need to formalize edge vs leaf - or decide to collapse them.

then summarize all the changes you've made after you accomplish all of the above. also, dont forget to catch all these seeds

## .settled
- a branch on "is this record new?" is no cure; the sms example with it is a negative
- the typical path: the vendor keeps no key, so our own storage does: a domain object unique on our key, with a ref to the vendor's side
- the sdk is a raw communicator; it never has dao operations
- the translation from declarative to imperative lives in an operation of ours that pairs the dao with the sdk, with an `operational.router` on the recorded outcome
- that is structural idempotency via unique keys and refs: it exists, so no step; it does not, so take the step
- what is left is concurrency, which structure removes too
- the pattern gets its own brief, with three examples that name no private repo, service, or person
- edge vs leaf must be formalized, or collapsed

## .landed
| artifact | where |
|---|---|
| the pattern | `src/domain.roles/architect/briefs/practices/domain.operations/howto.converge-a-declared-end-at-the-edge.md` |
| the three examples | `howto.converge-a-declared-end-at-the-edge.example=sms-keyed-in-our-storage.md`, `.example=customer-keyed-by-a-natural-key-at-the-vendor.md`, `.example=role-keyed-by-the-vendor.md` |
| edge vs leaf | the `.edge vs leaf` section of the pattern; cited from `define.domain-operation-grains.md` |
| the surf-school demo, example 5 | `define.structural-idempotency.demo.surf-school.md` |
| the edge terms | `define.structural-idempotency.md`, `rule.forbid.operational-idempotency.md`, `rule.forbid.imperative-escalations.md` (+ `.min`), `rule.require.structural-idempotency.md`, the philosophy brief |

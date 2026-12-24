# rule.forbid.app-code-typed-outside-its-app-namespace

## .what

never type what our app sends to, or receives from, `svcGateway` by any shape but the `App*` namespace's own. the gateway returns `App*.$Dobj`; the app reads `App*.$Dobj`, by that name, from the one package that declares it.

```ts
// 👎 in the app
const surfer: SvcSurfers.Surfer = await svcGateway.getSurfer();           // the service's type
const surfer: { uuid: string; name: string } = await svcGateway.getSurfer(); // a shape written by hand
interface UiSurfer { uuid: string; name: string; skill: string }          // a second copy of the object
const surfer = (await svcGateway.getSurfer()) as any;

// 👍 in the app
const surfer: AppCommon.Surfer = await svcGateway.getSurfer();
```

## .what each side does

| side | does |
|---|---|
| the `App*` package | declares each object, input, and output that crosses, at least as an alias of the `Svc*` type. it is the one declaration both ends import |
| `svcGateway` | types every input and output by `App*`. casts `Svc* → App*` on the way out and `App* → Svc*` on the way in, by named transformers. it is the only code that imports both namespaces |
| the app | imports `App*` only. treats `App*.$Dobj` as its domain objects. sends intent as `App*` inputs, and points at objects by ref |

## .why

- **one declaration is the contract.** the app and the gateway are two ends of one `App*` contract. a shape the app writes for itself is a second declaration: the gateway changes the first, and the app compiles against the second
- **the app never sees inside.** an app that imports `Svc*` is tied to the pace of the service, and reads fields the `App*` contract chose to withhold (`rule.forbid.contract-types-borrowed-across-namespaces`)
- **the compiler does the review.** with one shared declaration, a change to `App*.Surfer` breaks the app's build at each use, at devtime, in place of a blank screen at runtime
- **the app owns intent, not objects.** it has no need of its own `Surfer`; it has need of what the actor means to do with one

## .what is not a second copy

the app's own concepts, under their own names, built from `App*` objects by named transformers:

- a view shape: `SurferCardView`, cast by `asSurferCardView({ surfer })`
- a form draft: `LessonDraft`, the actor's intent before it is sent
- a cache of the gateway's answer, typed `App*.$Dobj`, never decided from in place of the service

the test: does it carry the object's own noun alone (`Surfer`, `UiSurfer`, `SurferDto`)? then it is a copy.

## .the smell

- an import of a `Svc*` package in app code
- an inline object type, or `any`, on a gateway call
- a type in the app whose fields repeat an `App*` object's
- a cast in the app from the gateway's answer to the app's "own" shape of that object
- a field the app reads that the `App*` type does not declare

## .the test

*delete a field from the `App*` type. does every use in the app fail to compile?* yes → sound. no → the app reads it through another shape.

## .the cure

1. declare the object in the `App*` package, as an alias where it agrees with `Svc*`
2. type the gateway's contract by it
3. in the app, replace each other shape with `App*.$Dobj`
4. keep view and draft shapes as the app's own concepts, cast from `App*` by name

## .enforcement

- app code that imports a `Svc*` type = **blocker**
- a gateway call in the app typed by an inline shape, `any`, or a cast = **blocker**
- a copy of an `App*` object declared in the app under the object's own noun = **blocker**
- a view or draft shape built from an `App*` object inline, with no named transformer = **nitpick**

## .the name of the client

in app code, the client of the gateway is named `svcGateway`, for the service it reaches. it is not `Sdk*`: that prefix names a client of a contract another party owns (`catalog.of=contract-namespace.kind=sdk`), and the `App*` contract is ours.

## .note

no found case is recorded beside this rule.

## .see also

- `catalog.of=contract-namespace.kind=app` — the constraints on `App*`
- `rule.forbid.contract-types-borrowed-across-namespaces` — the gateway's half of this duty
- `rule.forbid.redeclared-domain-objects-across-services` — the same defect, between two services
- `rule.require.app-sends-unambiguous-intent` (domain.objects/owner/layer)

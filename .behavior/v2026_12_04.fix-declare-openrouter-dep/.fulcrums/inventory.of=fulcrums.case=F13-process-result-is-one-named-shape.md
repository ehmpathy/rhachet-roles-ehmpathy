# F13 — `ProcessResult` stays one named shape

## .the fork

peer review (arch-opport-decomposition nitpick.1) asks to write `{ exitCode; stdout; stderr }` inline on `runProcess` and drop the `ProcessResult` alias, per `rule.forbid.io-as-interfaces`, which prefers inline shapes unless a shape is reused by 3+ procedures.

options:

- **inline it** — one three-field shape written on `runProcess`, on `genConsumerWithInstall`, and on `asLinkFailureMessage`
- **keep the alias** — one name for the shape of a finished child process

## .taken, why

keep the alias. the shape is used by `runProcess` (return), `genConsumerWithInstall` (the `install` field), and `asLinkFailureMessage` takes the same three fields, so three procedures share it. a field rename then edits one declaration rather than three.

## .rework

clean — the inline form is a mechanical edit of two signatures.

## .confidence — 65%, why not higher

`asLinkFailureMessage` lives in another file and declares its own inline shape, so the reuse is structural rather than by import. a reviewer may count the alias as two uses, not three.

## .where

- `blackbox/package.consumer-install.acceptance.test.ts` — `type ProcessResult`
- `src/.test/asLinkFailureMessage.ts` — the structurally equal input shape

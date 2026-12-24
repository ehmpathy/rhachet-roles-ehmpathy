# F33 · a peer may call the owner's domain-operation endpoint

## .the fork

house `rule.require.one-writer-per-resource` said a peer never asks the owner to change the resource. its siblings `command-messages` and `consumer-decides` allow the endpoint call, and so do lifted `one-writer-per-fact`, `allocation-by-the-owner-alone`, `writes-into-a-peer-domain`.

- (a) fix the house file: a peer calls the owner's endpoint and handles a refusal, or publishes its own fact; never a write past the contract, never a command message
- (b) keep "never asks"; rewrite the lifted rules to "publish only"

## .taken: (a)

## .rework: clean

## .confidence: 88%

## .where

`domain.events/rule.require.one-writer-per-resource.md` and its catalog member; `domain.objects/owner/rule.require.one-writer-per-fact.md`

## .verdict

best-guess.

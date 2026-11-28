# F34 · a read-only, event-fed peer copy is allowed

## .the fork

lifted `mirrors-of-intra-org-resources` and the ownership registry banned every peer copy. house `one-writer-per-resource`, `latest-version-wins` (`daoLessonCopy.upsert`), and `self-contained-facts` keep one.

- (a) allow a copy of the fields a peer acts on, read-only, fed only by the owner's facts, never decided from
- (b) ban all copies; narrow `latest-version-wins` to decisions only

## .taken: (a)

a decision reads the owner at decision time (`read-the-owner-at-decision-time`).

## .rework: clean

## .confidence: 85%

## .where

`domain.objects/owner/rule.forbid.mirrors-of-intra-org-resources.md`, `rule.require.domain-ownership-registry.md`, `domain.contracts/howto.audit-a-contract-surface.md`, the contracts `[philosophy]` brief (+ `.min`)

## .verdict

best-guess.

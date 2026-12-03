# F22 — bhrain's `route.drive` emit blemishes snap as shipped

- **the fork**: a reviewer (i001: ergo-snapshot-visual-blemishes) flags the empty `├─`/`└─` wrapper and the doubled `are you here?` in the reopened-drive snapshot. (a) snap bhrain's emit whole, strip only the spaces at each line end, and reseed the structure upstream · (b) rewrite the emit in the mask, so the snap hides the upstream shape
- **taken**: (a)
- **why**:
  - the emit belongs to bhrain; a mask that rewrites it would snap a render no driver sees, and the test would prove the mask
  - line-end spaces are this test's own mask to clean, so they are stripped
- **rework**: clean — a mask edit, then resnap
- **confidence**: 75%
- **where**: `skills/declapract.upgrade.guard.integration.test.ts` `asEmitMasked`; dream `.dream/v2026_12_02.reseed.bhrain-drive-emit-blemishes.md`
- **verdict**: —

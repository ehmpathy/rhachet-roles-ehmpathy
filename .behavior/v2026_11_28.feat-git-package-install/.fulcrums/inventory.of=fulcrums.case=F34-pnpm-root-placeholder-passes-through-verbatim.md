# F34 — pnpm's `<ROOT>` placeholder passes through the stale-lock render verbatim

- **fork**: rewrite pnpm's `<ROOT>/package.json` to `<tree>/package.json` in the mask, so one placeholder names the tree root · or leave pnpm's line as pnpm printed it
- **taken**: the second. the verb passes pnpm's error line through verbatim so a human can grep pnpm's own words. `<ROOT>` is pnpm's literal text: no test source writes it, and both maskers turn the real root into `<tree>`, so a real path in that line would read `<tree>`. a mask that rewrites `<ROOT>` would make the snapshot quote a line pnpm never printed
- **rework**: clean. one `.replace` in each of the two `asSnap` masks, then a resnap
- **confidence**: 85%. the inconsistency a reader sees is real; the source is pnpm, and a snapshot that misquotes its subject costs more than two placeholders
- **where**: `[case34]` t0 (integration) and acceptance `[case1]` t6 stale-lock snapshots; lane r6 nitpick.1 of `.reviews/peer/5.3.verification._.review.i002.833c7714e81a6bebca.*`
- **verdict**: —

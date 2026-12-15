# F5 — `npm ci` in the alternatives

- **fork**: drop `npm ci` from the shared entry, or keep it beside `set.package.install` for the npm heads
- **taken**: split the entry. `pnpm install` / `pnpm i` → `rhx git.package.install --mode apply` alone. `npm install` / `npm i` / `pnpm add` keep `npm ci` + `set.package.install`, since the mechanic role boots in npm repos too
- **evidence**: this repo has `pnpm-lock.yaml`, no `package-lock.json`, `packageManager: pnpm@10.24.0`; `npm ci` refuses with no `package-lock.json`
- **rework**: clean. one jsonc entry
- **confidence**: 75%
- **where**: case=5
- **landed**: the split stays; the pnpm side widened past "alone". `pnpm install` / `pnpm i` name four lines: the live apply, `--lock refresh`, the fresh-tree birth, and `set.package.install` (`pnpm install <pkg>` is an add). `pnpm add` got its own entry with `set.package.install` alone, since no pnpm head may be offered `npm ci`. `npm install` / `npm i` keep `npm ci` + `set.package.install`. case=5 and o5 now render this set
- **verdict**: —

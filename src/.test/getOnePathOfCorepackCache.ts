import { join } from 'node:path';

/**
 * .what = find where corepack keeps its cache under a home dir
 * .why = the pnpm and npm shims fetch their binary from `$HOME/.cache/node/corepack`
 */
export const getOnePathOfCorepackCache = (input: { home: string }): string =>
  join(input.home, '.cache', 'node', 'corepack');

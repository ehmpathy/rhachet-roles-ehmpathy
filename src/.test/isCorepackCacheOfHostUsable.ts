import { existsSync } from 'node:fs';

/**
 * .what = answer whether COREPACK_HOME should point at the host's corepack cache
 * .why = the pin gives a run a fresh HOME with no cache, so corepack must read the host's. it
 *        points there only when the caller chose none and the host cache is on disk
 */
export const isCorepackCacheOfHostUsable = (input: {
  declared: string | null;
  cache: string;
}): boolean => {
  if (input.declared) return false;
  return existsSync(input.cache);
};

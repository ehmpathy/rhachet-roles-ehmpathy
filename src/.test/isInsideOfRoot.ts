import * as path from 'node:path';

/**
 * .what = answer whether a real path is the root or sits under it
 * .why = the fence grades each write by the roots it may reach, and each link by the real HOME
 */
export const isInsideOfRoot = (input: {
  real: string;
  root: string;
}): boolean =>
  input.real === input.root ||
  input.real.startsWith(
    input.root.endsWith(path.sep) ? input.root : input.root + path.sep,
  );

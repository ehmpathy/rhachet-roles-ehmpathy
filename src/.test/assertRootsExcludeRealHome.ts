import * as path from 'node:path';

import { ConstraintError } from 'helpful-errors';

import { getAllRootsOfFence } from './getAllRootsOfFence';
import { getOneRealHomeOfFence } from './getOneRealHomeOfFence';

/**
 * .what = refuse a fence whose root is the real HOME, or a dir that contains it
 * .why = a root is a place a test may write. a root that contains the real HOME (a run from `$HOME`,
 *        from `/home`, or from `/`) makes every path under the real HOME a root, so the fence refuses
 *        no write and gives no signal. the check runs at install, so the fence is never a silent no-op
 */
export const assertRootsExcludeRealHome = (): void => {
  const home = getOneRealHomeOfFence();
  const roots = getAllRootsOfFence();
  const rootOfHome = roots.find(
    (root) =>
      root === path.sep || home === root || home.startsWith(root + path.sep),
  );
  if (rootOfHome === undefined) return;
  throw new ConstraintError(
    'the fence of the real HOME has a root that contains the real HOME, so it would refuse no write',
    {
      root: rootOfHome,
      realHome: home,
      hint: 'run jest from the repo root, which sits inside no root that contains the real HOME',
    },
  );
};

import { ConstraintError } from 'helpful-errors';

import { asRealPathOfWrite } from './asRealPathOfWrite';
import { asTreestructOfRoots } from './asTreestructOfRoots';
import { getAllRootsOfFence } from './getAllRootsOfFence';
import { isDeviceWrite } from './isDeviceWrite';
import { isInsideOfRoot } from './isInsideOfRoot';

/**
 * .what = refuse a write whose real path lands outside the roots
 * .why = a test writes under the repo or a temp dir. a path that reaches elsewhere, direct or through
 *        a link, can land in a human's real HOME. the check runs on the real path, so a link in a
 *        temp dir that points out of it is graded by where it points
 * .note = the root check comes first: the repo itself lives under HOME (~/git/...), so a write into a
 *         root proceeds wherever the root lives
 */
export const assertWriteInsideRoots = (input: { path: string }): void => {
  const real = asRealPathOfWrite({ path: input.path });

  // a device is graded by the path as typed too: /dev/stdout is a link to a pty or a pipe
  if (isDeviceWrite({ real: input.path }) || isDeviceWrite({ real })) return;

  const roots = getAllRootsOfFence();
  if (roots.some((root) => isInsideOfRoot({ real, root }))) return;

  // the treestruct carries every fact, so no metadata repeats them
  throw new ConstraintError(
    [
      'a test may not write outside the repo or temp dir',
      `   ├─ path: ${input.path}`,
      `   ├─ real: ${real}`,
      '   ├─ roots',
      ...asTreestructOfRoots({ roots }),
      '   └─ fix: write under a root; to stand in for a home file, use process.env.HOME (a per-run temp dir)',
    ].join('\n'),
  );
};

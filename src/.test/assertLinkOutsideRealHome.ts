import { ConstraintError } from 'helpful-errors';

import { asRealPathOfTarget } from './asRealPathOfTarget';
import { getOneRealHomeOfFence } from './getOneRealHomeOfFence';
import { getAllRootsOfFence } from './getAllRootsOfFence';
import { isExecutableFile } from './isExecutableFile';
import { isInsideOfRoot } from './isInsideOfRoot';

/**
 * .what = refuse a link whose target sits under the real HOME and outside every root, unless the
 *         target is an executable file
 * .why = a child process cannot be fenced, so a link into the real HOME is refused at birth: no child
 *        can ever inherit one and write through it. a link to an absent path outside the real HOME
 *        (`/nonexistent/...`) proceeds, since a write through it reaches no HOME
 * .note = a relative target is read against the real dir of the link, as the os reads it. the root
 *         check comes first, since a root can sit inside the real HOME
 */
export const assertLinkOutsideRealHome = (input: {
  target: string;
  link: string;
}): void => {
  const real = asRealPathOfTarget({ target: input.target, link: input.link });

  // a target inside a root is no harm, wherever the root lives
  const roots = getAllRootsOfFence();
  if (roots.some((root) => isInsideOfRoot({ real, root }))) return;

  // a target outside the real HOME reaches no HOME
  const realHome = getOneRealHomeOfFence();
  if (!isInsideOfRoot({ real, root: realHome })) return;

  // a link to a tool binary under the HOME (fnm, nvm, ~/.local) is run, never written through
  if (isExecutableFile({ real })) return;

  throw new ConstraintError(
    [
      'a test may not link into the real HOME',
      `   ├─ link: ${input.link}`,
      `   ├─ target: ${real}`,
      `   ├─ real home: ${realHome}`,
      '   └─ fix: point the link at a path under process.env.HOME (a per-run temp dir), or at /nonexistent/... if the target need not exist',
    ].join('\n'),
  );
};

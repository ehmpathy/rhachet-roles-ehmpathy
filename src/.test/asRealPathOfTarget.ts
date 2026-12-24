import * as path from 'node:path';

import { asRealPathOfWrite } from './asRealPathOfWrite';

/**
 * .what = find the real path a link's target reaches
 * .why = an os reads a relative target against the real dir of the link, never against the cwd
 */
export const asRealPathOfTarget = (input: {
  target: string;
  link: string;
}): string => {
  const dirOfLink = asRealPathOfWrite({ path: path.dirname(input.link) });
  return asRealPathOfWrite({
    path: path.isAbsolute(input.target)
      ? input.target
      : path.join(dirOfLink, input.target),
  });
};

import * as os from 'node:os';

import { ConstraintError } from 'helpful-errors';

import { asRealPathOfWrite } from './asRealPathOfWrite';

/**
 * .what = read the passwd home, or null when the uid has no passwd entry
 * .why = a container run with `--user <uid>` has no entry, and os.userInfo throws there
 */
const getOnePasswdHomeOrNull = (): string | null => {
  try {
    return os.userInfo().homedir;
  } catch {
    return null;
  }
};

/**
 * .what = find the real HOME the fence protects
 * .why = a test can set `$HOME` to any value, so the guard reads passwd, which a test cannot change
 * .note = TEST_FENCE_REAL_HOME is the one test seam: the clamp stands in a sentinel dir for the
 *         real HOME, so it proves the fence with no risk to the real one. read on each call, so a
 *         test sets and unsets it
 * .note = a uid with no passwd entry falls back to the host HOME the pin saved; with neither, the
 *         fence cannot know what to protect, so it halts with the fix
 */
export const getOneRealHomeOfFence = (): string => {
  const home =
    process.env.TEST_FENCE_REAL_HOME ??
    getOnePasswdHomeOrNull() ??
    process.env.TEST_HOME_OF_HOST;
  if (!home)
    throw new ConstraintError(
      'the fence of the real HOME cannot find the real HOME: the uid has no passwd entry and no host HOME was saved',
      { hint: 'set HOME before jest loads, so the pin saves it in TEST_HOME_OF_HOST' },
    );
  return asRealPathOfWrite({ path: home });
};

import * as os from 'node:os';
import * as path from 'node:path';

import { asRealPathOfWrite } from './asRealPathOfWrite';

/**
 * .what = find the roots a test may write under: the repo root, /tmp, and the os temp dir
 * .why = a fixture writes into the repo (snapshots, .log) or a temp dir. test-fns hardcodes /tmp,
 *        and other fixtures use os.tmpdir(), which differs where TMPDIR is set, so both are roots
 * .note = TEST_FENCE_ROOTS (a path-delimited list) replaces the roots, as a test seam: the clamp
 *         narrows the roots to a child's own work dir. read on each call. deduped by real path
 */
export const getAllRootsOfFence = (): string[] => {
  const declared = process.env.TEST_FENCE_ROOTS;
  const roots = declared
    ? declared.split(path.delimiter)
    : [process.cwd(), '/tmp', os.tmpdir()];
  return [
    ...new Set(Array.from(roots, (root) => asRealPathOfWrite({ path: root }))),
  ];
};

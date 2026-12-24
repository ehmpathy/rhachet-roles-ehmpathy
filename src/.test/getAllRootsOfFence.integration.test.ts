import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

import { getAllRootsOfFence } from './getAllRootsOfFence';

/**
 * .what = run a read of the roots with TEST_FENCE_ROOTS set (or unset), and put it back after
 * .why = the seam is process.env, which every test file of a worker shares
 * .note = deliberate mutation: the call under test reads process.env on each call
 */
const withRootsDeclared = <T>(input: { declared: string | null; work: () => T }): T => {
  const before = process.env.TEST_FENCE_ROOTS;
  if (input.declared === null) delete process.env.TEST_FENCE_ROOTS;
  if (input.declared !== null) process.env.TEST_FENCE_ROOTS = input.declared;
  try {
    return input.work();
  } finally {
    if (before === undefined) delete process.env.TEST_FENCE_ROOTS;
    if (before !== undefined) process.env.TEST_FENCE_ROOTS = before;
  }
};

describe('getAllRootsOfFence', () => {
  given('[case1] no roots declared', () => {
    when('[t0] the roots are read', () => {
      const roots = withRootsDeclared({
        declared: null,
        work: () => getAllRootsOfFence(),
      });

      then('the cwd, /tmp, and the os temp dir are roots, by real path', () => {
        expect(roots).toContain(fs.realpathSync(process.cwd()));
        expect(roots).toContain(fs.realpathSync('/tmp'));
        expect(roots).toContain(fs.realpathSync(os.tmpdir()));
      });

      then('no root repeats', () => {
        expect(new Set(roots).size).toEqual(roots.length);
      });
    });
  });

  given('[case2] roots declared, two of which share a real path', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'roots-of-fence' }));
    const dir = path.join(tempDir, 'work');
    const link = path.join(tempDir, 'work-link');
    beforeAll(() => {
      fs.mkdirSync(dir);
      fs.symlinkSync(dir, link);
    });

    when('[t0] the roots are read', () => {
      then('they are the declared roots, deduped by real path', () => {
        const roots = withRootsDeclared({
          declared: [dir, link, '/nonexistent/other'].join(path.delimiter),
          work: () => getAllRootsOfFence(),
        });
        expect(roots).toEqual([dir, '/nonexistent/other']);
      });
    });
  });
});

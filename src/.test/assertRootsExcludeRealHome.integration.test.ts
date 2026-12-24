import path from 'node:path';

import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { assertRootsExcludeRealHome } from './assertRootsExcludeRealHome';

describe('assertRootsExcludeRealHome', () => {
  const envBefore = { ...process.env };
  afterEach(() => {
    // .note = deliberate mutation: the seams are process.env, put back after each test
    process.env.TEST_FENCE_ROOTS = envBefore.TEST_FENCE_ROOTS;
    process.env.TEST_FENCE_REAL_HOME = envBefore.TEST_FENCE_REAL_HOME;
    if (envBefore.TEST_FENCE_ROOTS === undefined)
      delete process.env.TEST_FENCE_ROOTS;
    if (envBefore.TEST_FENCE_REAL_HOME === undefined)
      delete process.env.TEST_FENCE_REAL_HOME;
  });

  given('[case1] a real HOME that sits beside the roots', () => {
    const tempDir = genTempDir({ slug: 'roots-exclude-home' });
    when('[t0] the roots do not contain the real HOME', () => {
      then('it passes', () => {
        process.env.TEST_FENCE_ROOTS = path.join(tempDir, 'work');
        process.env.TEST_FENCE_REAL_HOME = path.join(tempDir, 'home');
        expect(() => assertRootsExcludeRealHome()).not.toThrow();
      });
    });
  });

  given('[case2] a root that is, or contains, the real HOME', () => {
    const tempDir = genTempDir({ slug: 'roots-contain-home' });
    when('[t0] a root is the real HOME', () => {
      then('it is refused', () => {
        process.env.TEST_FENCE_ROOTS = path.join(tempDir, 'home');
        process.env.TEST_FENCE_REAL_HOME = path.join(tempDir, 'home');
        const error = getError(() => assertRootsExcludeRealHome());
        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
    when('[t1] a root is an ancestor of the real HOME', () => {
      then('it is refused', () => {
        process.env.TEST_FENCE_ROOTS = tempDir;
        process.env.TEST_FENCE_REAL_HOME = path.join(tempDir, 'home');
        const error = getError(() => assertRootsExcludeRealHome());
        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
  });
});

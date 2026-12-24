import fs from 'node:fs';
import os from 'node:os';

import { given, then, when } from 'test-fns';

import { getOneRealHomeOfFence } from './getOneRealHomeOfFence';

/**
 * .what = run a read of the real HOME with TEST_FENCE_REAL_HOME set (or unset), and put it back after
 * .why = the seam is process.env, which every test file of a worker shares
 * .note = deliberate mutation: the call under test reads process.env on each call
 */
const withRealHomeDeclared = <T>(input: { declared: string | null; work: () => T }): T => {
  const before = process.env.TEST_FENCE_REAL_HOME;
  if (input.declared === null) delete process.env.TEST_FENCE_REAL_HOME;
  if (input.declared !== null) process.env.TEST_FENCE_REAL_HOME = input.declared;
  try {
    return input.work();
  } finally {
    if (before === undefined) delete process.env.TEST_FENCE_REAL_HOME;
    if (before !== undefined) process.env.TEST_FENCE_REAL_HOME = before;
  }
};

describe('getOneRealHomeOfFence', () => {
  given('[case1] no seam set', () => {
    when('[t0] the real HOME is read', () => {
      then('it is the passwd home by real path, never process.env.HOME', () => {
        const home = withRealHomeDeclared({
          declared: null,
          work: () => getOneRealHomeOfFence(),
        });
        expect(home).toEqual(fs.realpathSync(os.userInfo().homedir));
        expect(home).not.toEqual(process.env.HOME);
      });
    });
  });

  given('[case2] a seam set to a dir that is absent', () => {
    when('[t0] the real HOME is read', () => {
      then('it is the seam', () => {
        const home = withRealHomeDeclared({
          declared: '/nonexistent/home/seaturtle',
          work: () => getOneRealHomeOfFence(),
        });
        expect(home).toEqual('/nonexistent/home/seaturtle');
      });
    });
  });
});

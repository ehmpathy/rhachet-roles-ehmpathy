import fs from 'node:fs';
import path from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

import { useHomeOfTestRun } from './useHomeOfTestRun';

const KEYS = ['HOME', 'TEST_HOME_OF_HOST', 'COREPACK_HOME'] as const;

/**
 * .what = run a call that changes the env, and put each key back after
 * .why = useHomeOfTestRun pins HOME for the whole process, so a test must restore it
 * .note = a null value means the key is unset
 * .note = deliberate mutation: the call under test reads process.env, so the env is set here and
 *         put back in the finally
 */
const withEnvRestored = <T>(input: {
  env: Record<(typeof KEYS)[number], string | null>;
  work: () => T;
}): T => {
  const setEnv = (env: Record<(typeof KEYS)[number], string | null>): void =>
    Array.from(KEYS).forEach((key) => {
      const value = env[key];
      if (value === null) delete process.env[key];
      if (value !== null) process.env[key] = value;
    });
  const before = {
    HOME: process.env.HOME ?? null,
    TEST_HOME_OF_HOST: process.env.TEST_HOME_OF_HOST ?? null,
    COREPACK_HOME: process.env.COREPACK_HOME ?? null,
  };
  setEnv(input.env);
  try {
    return input.work();
  } finally {
    setEnv(before);
  }
};

describe('useHomeOfTestRun', () => {
  given('[case1] a host HOME with a corepack cache', () => {
    const hostHome = fs.realpathSync(genTempDir({ slug: 'use-home-host' }));
    const corepack = path.join(hostHome, '.cache', 'node', 'corepack');

    // made at collection, since each pin below runs at collection too
    fs.mkdirSync(corepack, { recursive: true });

    when('[t0] the pin is made', () => {
      const result = withEnvRestored({
        env: { HOME: hostHome, TEST_HOME_OF_HOST: null, COREPACK_HOME: null },
        work: () => {
          useHomeOfTestRun();
          return {
            home: process.env.HOME,
            host: process.env.TEST_HOME_OF_HOST,
            corepack: process.env.COREPACK_HOME,
          };
        },
      });

      then('HOME is a fresh dir, not the host HOME', () => {
        expect(result.home).not.toEqual(hostHome);
        expect(fs.existsSync(result.home!)).toBe(true);
      });

      then('the host HOME is saved', () => {
        expect(result.host).toEqual(hostHome);
      });

      then('corepack reads the host cache', () => {
        expect(result.corepack).toEqual(corepack);
      });
    });

    when('[t1] the pin is made twice', () => {
      const result = withEnvRestored({
        env: { HOME: hostHome, TEST_HOME_OF_HOST: null, COREPACK_HOME: null },
        work: () => {
          useHomeOfTestRun();
          useHomeOfTestRun();
          return { host: process.env.TEST_HOME_OF_HOST };
        },
      });

      then('the host HOME is still the first one, never the pin', () => {
        expect(result.host).toEqual(hostHome);
      });
    });

    when('[t2] the caller chose its own corepack home', () => {
      const result = withEnvRestored({
        env: {
          HOME: hostHome,
          TEST_HOME_OF_HOST: null,
          COREPACK_HOME: '/nonexistent/corepack',
        },
        work: () => {
          useHomeOfTestRun();
          return { corepack: process.env.COREPACK_HOME };
        },
      });

      then('the choice is kept', () => {
        expect(result.corepack).toEqual('/nonexistent/corepack');
      });
    });
  });

  given('[case3] a host with no HOME', () => {
    when('[t0] the pin is made', () => {
      const result = withEnvRestored({
        env: { HOME: null, TEST_HOME_OF_HOST: null, COREPACK_HOME: null },
        work: () => {
          useHomeOfTestRun();
          return {
            home: process.env.HOME,
            host: process.env.TEST_HOME_OF_HOST,
          };
        },
      });

      then('HOME is still pinned to a fresh dir', () => {
        expect(fs.existsSync(result.home!)).toBe(true);
      });

      then('no host HOME is saved', () => {
        expect(result.host).toBeUndefined();
      });
    });
  });

  given('[case4] a host env that names a claude config dir', () => {
    const hostHome = fs.realpathSync(genTempDir({ slug: 'use-home-claude' }));

    when('[t0] the pin is made', () => {
      // .note = deliberate mutation: the var is set for the call under test and put back in the finally
      const before = process.env.CLAUDE_CONFIG_DIR;
      const result = withEnvRestored({
        env: { HOME: hostHome, TEST_HOME_OF_HOST: null, COREPACK_HOME: null },
        work: () => {
          process.env.CLAUDE_CONFIG_DIR = '/nonexistent/live/.claude';
          try {
            useHomeOfTestRun();
            return {
              home: process.env.HOME,
              claude: process.env.CLAUDE_CONFIG_DIR,
            };
          } finally {
            if (before === undefined) delete process.env.CLAUDE_CONFIG_DIR;
            if (before !== undefined) process.env.CLAUDE_CONFIG_DIR = before;
          }
        },
      });

      then('the config dir moves into the pinned HOME', () => {
        expect(result.claude).not.toEqual('/nonexistent/live/.claude');
        expect(result.claude!.startsWith(result.home!)).toBe(true);
      });
    });
  });

  given('[case2] a host HOME with no corepack cache', () => {
    const hostHome = fs.realpathSync(genTempDir({ slug: 'use-home-bare' }));

    when('[t0] the pin is made', () => {
      const result = withEnvRestored({
        env: { HOME: hostHome, TEST_HOME_OF_HOST: null, COREPACK_HOME: null },
        work: () => {
          useHomeOfTestRun();
          return { corepack: process.env.COREPACK_HOME };
        },
      });

      then('no corepack home is set', () => {
        expect(result.corepack).toBeUndefined();
      });
    });
  });
});

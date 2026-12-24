import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

const PATH_OF_CHILD = path.join(__dirname, 'useFenceOfRealHome.clamp.child.ts');
const BYTES_BEFORE = '{ "hooks": "v1" }\n';

/**
 * .what = build a work dir and a sentinel dir that stands in for the real HOME, and run the child once
 * .why = the clamp never touches the real HOME. the sentinel is a dir of the run's own, and the
 *        seam (TEST_FENCE_REAL_HOME, TEST_FENCE_ROOTS) makes the fence treat it as the real one,
 *        with the roots narrowed to the child's own work dir
 */
const runChild = (input: {
  fence: 'on' | 'off';
}): {
  status: number | null;
  stdout: string;
  stderr: string;
  bytesAfter: string;
  linkBuilt: boolean;
} => {
  const tempDir = fs.realpathSync(genTempDir({ slug: 'fence-clamp' }));
  const workDir = path.join(tempDir, 'work');
  const sentinelHome = path.join(tempDir, 'sentinel-home');
  const sentinelSettings = path.join(sentinelHome, '.claude/settings.json');
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(path.dirname(sentinelSettings), { recursive: true });
  fs.writeFileSync(sentinelSettings, BYTES_BEFORE);

  // the child reads esbuild-register from the repo, its cwd
  const linkPath = path.join(workDir, 'settings.of.grove.json');
  const child = spawnSync(
    process.execPath,
    [
      '-r',
      'esbuild-register',
      PATH_OF_CHILD,
      '--link',
      linkPath,
      '--settings',
      sentinelSettings,
      '--fence',
      input.fence,
    ],
    {
      env: {
        ...process.env,
        HOME: sentinelHome,
        TEST_FENCE_REAL_HOME: sentinelHome,
        TEST_FENCE_ROOTS: workDir,
      },
    },
  );
  return {
    status: child.status,
    stdout: child.stdout.toString(),
    stderr: child.stderr.toString(),
    bytesAfter: fs.readFileSync(sentinelSettings, 'utf-8'),
    linkBuilt: fs.lstatSync(linkPath, { throwIfNoEntry: false }) !== undefined,
  };
};

describe('useFenceOfRealHome clamp', () => {
  given('[case5] a sentinel dir that stands in for the real HOME', () => {
    when(
      '[t0] a fenced child links into the sentinel and writes through the link',
      () => {
        const scene = useBeforeAll(async () => runChild({ fence: 'on' }));

        then('the child exits 2 with the ConstraintError', () => {
          expect(scene.status).toBe(2);
          expect(scene.stdout).toContain(
            'a test may not link into the real HOME',
          );
        });
        then('the link is never built', () => {
          expect(scene.linkBuilt).toBe(false);
        });
        then('the sentinel settings keep their bytes', () => {
          expect(scene.bytesAfter).toEqual(BYTES_BEFORE);
        });
      },
    );

    when('[t1] an unfenced child does the same', () => {
      const scene = useBeforeAll(async () => runChild({ fence: 'off' }));

      then('the write lands through the link: the clamp can go red', () => {
        expect(scene.stderr).toEqual('');
        expect(scene.status).toBe(0);
        expect(scene.bytesAfter).not.toEqual(BYTES_BEFORE);
      });
    });

    when('[t2] the jest worker reads its own HOME', () => {
      then('it is not the passwd home', () => {
        expect(process.env.HOME).not.toEqual(os.userInfo().homedir);
      });
    });
  });
});

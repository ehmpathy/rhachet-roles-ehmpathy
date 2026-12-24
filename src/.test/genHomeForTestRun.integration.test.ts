import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

import { given, then, when } from 'test-fns';

import { genHomeForTestRun } from './genHomeForTestRun';

describe('genHomeForTestRun', () => {
  given('[case1] two calls', () => {
    when('[t0] each makes a home', () => {
      const one = genHomeForTestRun();
      const two = genHomeForTestRun();

      then('each home is a dir under the os temp dir', () => {
        expect(fs.statSync(one).isDirectory()).toBe(true);
        expect(one.startsWith(fs.realpathSync(os.tmpdir()))).toBe(true);
      });

      then('the homes differ, and each is a real path', () => {
        expect(one).not.toEqual(two);
        expect(fs.realpathSync(one)).toEqual(one);
      });

      then('a home is no passwd home', () => {
        expect(one).not.toEqual(os.userInfo().homedir);
      });
    });
  });

  given('[case2] a process that makes a home and then exits', () => {
    when('[t0] the process has exited', () => {
      const child = spawnSync(process.execPath, [
        '-r',
        'esbuild-register',
        '-e',
        "console.log(require('./src/.test/genHomeForTestRun').genHomeForTestRun())",
      ]);
      const homeOfChild = child.stdout.toString().trim();

      then('the child made a home, and the exit reclaimed it', () => {
        expect(child.status).toEqual(0);
        expect(homeOfChild.length).toBeGreaterThan(0);
        expect(fs.existsSync(homeOfChild)).toBe(false);
      });
    });
  });
});

import {
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PREFIX_OF_HOME = 'jest-home-';
const MS_OF_STALE_HOME = 24 * 60 * 60 * 1000;

/**
 * .what = remove the run homes a killed run left behind, older than a day
 * .why = the exit hook does not fire on SIGKILL, so a run killed at its bound leaves its home.
 *        a home a day old belongs to no live run
 */
const delAllStaleHomes = (): void =>
  Array.from(
    readdirSync(tmpdir()).filter((name) => name.startsWith(PREFIX_OF_HOME)),
    (name) => join(tmpdir(), name),
  )
    .filter((dir) => {
      try {
        return Date.now() - statSync(dir).mtimeMs > MS_OF_STALE_HOME;
      } catch {
        return false; // gone since the list: another run reclaimed it
      }
    })
    .forEach((dir) => rmSync(dir, { recursive: true, force: true }));

/**
 * .what = make a fresh temp dir to serve as the HOME of one test run
 * .why = a test, or a skill a test spawns, that writes `$HOME/...` must land in a dir the run
 *        owns, never in a human's real HOME
 * .note = the dir is reclaimed when the process that made it exits, and a killed run's dir is
 *         reclaimed by the next run, once it is a day old
 */
export const genHomeForTestRun = (): string => {
  delAllStaleHomes();
  const home = realpathSync(mkdtempSync(join(tmpdir(), PREFIX_OF_HOME)));
  process.once('exit', () => rmSync(home, { recursive: true, force: true }));
  return home;
};

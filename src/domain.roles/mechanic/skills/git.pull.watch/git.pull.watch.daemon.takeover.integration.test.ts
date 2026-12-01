import { type ChildProcess, spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

/**
 * .what = one daemon per box: a daemon of a newer key takes every watch of an older key's
 *         live daemon, held alerts with them, then retires that daemon via stop_watch_daemon_pid
 * .why  = each version booted its own daemon, and none retired the older ones: four ran at once
 *         on one box, 212 process births in 10s (#1563). first proven as the uladkasach/nheuron
 *         mechanic mod git.pull.watch.daemon.takeover.integration.test.ts
 * .mock = the older daemon is a stand-in process whose command line names the daemon file and
 *         its key, as the pid probe reads it; `gh` and `rhachet` are stubs that fail, so the
 *         newer daemon reads naught from github or keyrack
 * .why  = a real daemon of an older release cannot be booted from this tree; the takeover reads
 *         only the older key dir and the older pid, so the stand-in is all it can see
 * .real = the daemon under test runs for real, from its own copy, under a temp HOME
 */
jest.setTimeout(120_000);

const SKILL_DIR = __dirname;
const KEY_OLDER = '1.0.0+oldoldol';
const KEY_NEWER = '9.9.9+newnewne';
const STEM = 'ehmpathy.surf-demo.pr=7.clone=c1';

const asStateRoot = (home: string): string =>
  path.join(
    home,
    '.rhachet/storage/repo=ehmpathy/role=mechanic/skill=git.pull.watch',
  );

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const sleepMs = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

/**
 * .what = stop a child and its group, if it still lives
 */
const killQuiet = (child: ChildProcess | null): void => {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    try {
      process.kill(child.pid, 'SIGKILL');
    } catch {
      // already gone
    }
  }
};

describe('git.pull.watch.daemon takeover', () => {
  given(
    '[case1] a live daemon of an older key that holds one watch and one held alert',
    () => {
      const scene = useBeforeAll(async () => {
        const home = genTempDir({ slug: 'watch-takeover', git: false });
        const bin = path.join(home, 'bin');
        const tools = path.join(home, 'tools');
        const fake = path.join(home, 'fake');
        const root = path.join(home, 'surf-demo');
        const dirOlder = path.join(asStateRoot(home), `v=${KEY_OLDER}`);
        const dirNewer = path.join(asStateRoot(home), `v=${KEY_NEWER}`);
        [bin, tools, fake, root].forEach((dir) =>
          fs.mkdirSync(dir, { recursive: true }),
        );

        // the daemon runs from its own copy of the skill files, as gen_watch_daemon spawns it
        fs.readdirSync(SKILL_DIR)
          .filter((name) => name.endsWith('.sh'))
          .forEach((name) =>
            fs.copyFileSync(path.join(SKILL_DIR, name), path.join(bin, name)),
          );
        fs.writeFileSync(path.join(tools, 'gh'), '#!/bin/sh\nexit 1\n', {
          mode: 0o755,
        });
        fs.writeFileSync(path.join(tools, 'rhachet'), '#!/bin/sh\nexit 1\n', {
          mode: 0o755,
        });

        // the older daemon: a process whose command line names the daemon file and its key
        fs.writeFileSync(
          path.join(fake, 'git.pull.watch.daemon.sh'),
          '#!/usr/bin/env bash\nwhile true; do sleep 1; done\n',
        );
        const older = spawn(
          'bash',
          [path.join(fake, 'git.pull.watch.daemon.sh'), KEY_OLDER],
          { stdio: 'ignore', detached: true },
        );
        older.unref();

        // its watch, its held alert, and its pid record
        fs.mkdirSync(path.join(dirOlder, 'watches'), { recursive: true });
        fs.mkdirSync(path.join(dirOlder, 'outbox'), { recursive: true });
        fs.writeFileSync(
          path.join(dirOlder, 'watches', `${STEM}.json`),
          JSON.stringify({
            repo: 'ehmpathy/surf-demo',
            pr: 7,
            cloneSerial: 'c1',
            cloneSlug: 'mechanic',
            repoRoot: root,
            primed: true,
            watchId: 'w7',
            cursors: {},
          }),
        );
        fs.writeFileSync(
          path.join(dirOlder, 'outbox', `${STEM}.1.1.1.json`),
          JSON.stringify({ text: 'held word', tries: 0 }),
        );
        fs.writeFileSync(
          path.join(dirOlder, 'daemon.pid'),
          JSON.stringify({
            pid: older.pid,
            key: KEY_OLDER,
            bootedAt: '2026-01-01T00:00:00Z',
          }),
        );
        return { home, bin, tools, root, dirOlder, dirNewer, older };
      });

      let newer: ChildProcess | null = null;
      afterAll(() => {
        killQuiet(newer);
        killQuiet(scene.older);
      });

      when('[t0] a daemon of a newer key boots', () => {
        const result = useThen('the takeover runs', async () => {
          // stdout goes to daemon.log, as gen_watch_daemon spawns it
          fs.mkdirSync(scene.dirNewer, { recursive: true });
          const logFd = fs.openSync(
            path.join(scene.dirNewer, 'daemon.log'),
            'a',
          );
          newer = spawn(
            'bash',
            [path.join(scene.bin, 'git.pull.watch.daemon.sh'), KEY_NEWER],
            {
              cwd: scene.home,
              stdio: ['ignore', logFd, logFd],
              detached: true,
              env: {
                ...process.env,
                HOME: scene.home,
                PATH: `${scene.tools}:${process.env.PATH}`,
                GIT_PULL_WATCH_TICK_SECONDS: '1',
              },
            },
          );
          newer.unref();
          // await the retire end state: the stop lands before the pid record is cleared
          const isRetired = (): boolean =>
            !isAlive(scene.older.pid!) &&
            !fs.existsSync(path.join(scene.dirOlder, 'daemon.pid'));
          for (let i = 0; i < 150 && !isRetired(); i++) {
            await sleepMs(200);
          }
          return {
            olderAlive: isAlive(scene.older.pid!),
            newerAlive: isAlive(newer.pid!),
            watchNewer: fs.existsSync(
              path.join(scene.dirNewer, 'watches', `${STEM}.json`),
            ),
            watchOlder: fs.existsSync(
              path.join(scene.dirOlder, 'watches', `${STEM}.json`),
            ),
            outboxNewer: fs.existsSync(path.join(scene.dirNewer, 'outbox'))
              ? fs
                  .readdirSync(path.join(scene.dirNewer, 'outbox'))
                  .filter((name) => name.startsWith(STEM))
              : [],
            pidOlder: fs.existsSync(path.join(scene.dirOlder, 'daemon.pid')),
            pidNewer: fs.existsSync(path.join(scene.dirNewer, 'daemon.pid'))
              ? JSON.parse(
                  fs.readFileSync(
                    path.join(scene.dirNewer, 'daemon.pid'),
                    'utf-8',
                  ),
                ).pid
              : null,
            log: fs.existsSync(path.join(scene.dirNewer, 'daemon.log'))
              ? fs.readFileSync(
                  path.join(scene.dirNewer, 'daemon.log'),
                  'utf-8',
                )
              : '',
          };
        });

        then(
          'it takes the watch, with its held alert, into its own key dir',
          () => {
            expect(result.watchNewer).toBe(true);
            expect(result.watchOlder).toBe(false);
            expect(result.outboxNewer).toHaveLength(1);
          },
        );

        then('the older daemon is stopped, and its pid record cleared', () => {
          expect(result.olderAlive).toBe(false);
          expect(result.pidOlder).toBe(false);
          expect(result.log).toContain(
            `retire daemon pid ${scene.older.pid} of v${KEY_OLDER}: its watches are taken`,
          );
        });

        then('the newer daemon lives, the one daemon of the box', () => {
          expect(result.newerAlive).toBe(true);
          expect(result.pidNewer).toEqual(newer!.pid);
        });
      });
    },
  );
});

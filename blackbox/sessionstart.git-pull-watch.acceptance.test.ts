import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestDir, invokeHook } from './.test/invokeHook';

/**
 * .what = acceptance tests for the sessionstart.git-pull-watch hook, run from the linked role
 * .why  = claude code runs the hook from the linked `.agent/` dir, never from src; the
 *         link, the relative source of the watch skill, and the silence a session sees
 *         with naught to do must hold on that road. the spawn, replace, boot-death and
 *         lock faults are proven in sessionstart.git-pull-watch.integration.test.ts
 * .note = HOME points at a temp dir, so the hook reads a box with no watches and
 *         never sees the runner's own pr-watch state
 */
describe('sessionstart.git-pull-watch, via the linked role', () => {
  given(
    '[case1] a repo with the mechanic role linked, on a box with no watches',
    () => {
      const scene = useBeforeAll(async () => ({
        dir: await genTestDir({
          slug: 'sessionstart-git-pull-watch-acceptance',
        }),
        home: genTempDir({
          slug: 'sessionstart-git-pull-watch-home',
          git: false,
        }),
      }));

      when('[t0] the session is not an enrolled clone', () => {
        const result = useThen('the hook runs', async () =>
          invokeHook({
            hookName: 'sessionstart.git-pull-watch.sh',
            stdin: '{}',
            cwd: scene.dir,
            env: { HOME: scene.home, RHACHET_CLONE_SERIAL: undefined },
          }),
        );
        then('it exits 0 and says naught', () => {
          expect(result.code).toBe(0);
          expect(result.stdout).toEqual('');
          expect(result.stderr).toEqual('');
        });
      });

      when('[t1] the session is a clone that holds no watch', () => {
        const result = useThen('the hook runs', async () =>
          invokeHook({
            hookName: 'sessionstart.git-pull-watch.sh',
            stdin: '{}',
            cwd: scene.dir,
            env: {
              HOME: scene.home,
              RHACHET_CLONE_SERIAL: 'a1a1a1a1-0000-4000-8000-0000000000ac',
            },
          }),
        );
        then('it exits 0 and says naught', () => {
          expect(result.code).toBe(0);
          expect(result.stdout).toEqual('');
          expect(result.stderr).toEqual('');
        });
        then('it spawns no daemon: the box holds no pr-watch state', () => {
          const stateRoot = path.join(
            scene.home,
            '.rhachet',
            'storage',
            'repo=ehmpathy',
            'role=mechanic',
            'skill=git.pull.watch',
          );
          const pids = fs.existsSync(stateRoot)
            ? fs
                .readdirSync(stateRoot, { recursive: true })
                .map(String)
                .filter((name) => name.endsWith('daemon.pid'))
            : [];
          expect(pids).toEqual([]);
        });
      });

      when('[t2] the clone holds a watch record that will not parse', () => {
        const result = useThen('the hook runs', async () => {
          // the key dir of the linked skill, as its own operations name it
          const ops = path.join(
            scene.dir,
            '.agent/repo=ehmpathy/role=mechanic/skills/git.pull.watch/git.pull.watch.operations.sh',
          );
          const keyDir = spawnSync(
            'bash',
            [
              '-c',
              'source "$1" && get_watch_key_dir "$(get_watch_key)"',
              '_',
              ops,
            ],
            { encoding: 'utf-8', env: { ...process.env, HOME: scene.home } },
          ).stdout.trim();
          fs.mkdirSync(path.join(keyDir, 'watches'), { recursive: true });
          fs.writeFileSync(
            path.join(keyDir, 'watches/ehmpathy.surf-demo.pr=9.clone=c3.json'),
            '{"repo": "ehmpathy/surf-de',
          );
          return invokeHook({
            hookName: 'sessionstart.git-pull-watch.sh',
            stdin: '{}',
            cwd: scene.dir,
            env: {
              HOME: scene.home,
              RHACHET_CLONE_SERIAL: 'a1a1a1a1-0000-4000-8000-0000000000ac',
            },
          });
        });
        then('it exits 0, so the session lives, and names the record', () => {
          expect(result.code).toBe(0);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: 1 pr-watch record(s) of v',
          );
          expect(result.stdout).toContain('rhx git.pull.watch get');
          expect(result.stderr).toContain('are unreadable');
        });
        then('stderr carries the same block as stdout, word for word', () => {
          expect(result.stderr).toEqual(result.stdout);
        });
        then('the fault tree reads the same on each run', () => {
          expect(
            result.stdout
              .split(scene.home)
              .join('<home>')
              .replace(/(v=?)[0-9][^\s/;]*\+[0-9a-f]{8}/g, '$1<key>'),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case2] a clone whose only watch sits under an older key, its repo root gone',
    () => {
      /**
       * .why = the respawn loop: a hook that counted this record spawned a daemon each
       *        session, which found naught to serve and exited. no daemon may serve it,
       *        so the hook must spawn naught and say naught
       */
      const serial = 'a1a1a1a1-0000-4000-8000-0000000000ad';
      const scene = useBeforeAll(async () => {
        const dir = await genTestDir({
          slug: 'sessionstart-git-pull-watch-acceptance-orphan',
        });
        const home = genTempDir({
          slug: 'sessionstart-git-pull-watch-home-orphan',
          git: false,
        });

        // the state root of the linked skill, as its own operations name it
        const ops = path.join(
          dir,
          '.agent/repo=ehmpathy/role=mechanic/skills/git.pull.watch/git.pull.watch.operations.sh',
        );
        const stateRoot = path.dirname(
          spawnSync(
            'bash',
            [
              '-c',
              'source "$1" && get_watch_key_dir "$(get_watch_key)"',
              '_',
              ops,
            ],
            { encoding: 'utf-8', env: { ...process.env, HOME: home } },
          ).stdout.trim(),
        );

        // a watch under an older key, whose repo root was a worktree since removed
        const watches = path.join(stateRoot, 'v=0.0.1+00000000', 'watches');
        fs.mkdirSync(watches, { recursive: true });
        fs.writeFileSync(
          path.join(watches, `ehmpathy.surf-demo.pr=1221.clone=${serial}.json`),
          JSON.stringify({
            repo: 'ehmpathy/surf-demo',
            pr: 1221,
            cloneSerial: serial,
            cloneSlug: 'mechanic',
            watchId: 'gone.1.1',
            repoRoot: path.join(home, 'worktree-removed'),
            primed: true,
            cursors: {},
          }),
        );
        return { dir, home, stateRoot };
      });

      when('[t0] a session of that clone starts', () => {
        const result = useThen('the hook runs', async () =>
          invokeHook({
            hookName: 'sessionstart.git-pull-watch.sh',
            stdin: '{}',
            cwd: scene.dir,
            env: { HOME: scene.home, RHACHET_CLONE_SERIAL: serial },
          }),
        );
        then('it exits 0 and says naught', () => {
          expect(result.code).toBe(0);
          expect(result.stdout).toEqual('');
        });
        then('it spawns no daemon', () => {
          const pids = fs
            .readdirSync(scene.stateRoot, { recursive: true })
            .map(String)
            .filter((name) => name.endsWith('daemon.pid'));
          expect(pids).toEqual([]);
        });
      });
    },
  );
});

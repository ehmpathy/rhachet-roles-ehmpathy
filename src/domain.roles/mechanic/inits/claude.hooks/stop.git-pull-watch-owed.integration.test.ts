import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { genWatchTestScene } from '../../skills/git.pull.watch/__test_utils__/genWatchTestScene';
import { waitForWatch } from '../../skills/git.pull.watch/__test_utils__/waitForWatch';

/**
 * .what = the stop hook prints each pr-watch alert the daemon could not say
 *         into its clone, once, and `get` names why the alert waits
 * .why  = `clone say` refuses some clones for good (a screen it cannot read);
 *         with no other door, such a clone never hears its pr
 */
/**
 * .mock = github (`gh api`), the clone registry and `clone say` (`rhachet`), and
 *         the keyrack token read answer from genWatchTestScene stub bins on PATH;
 *         the hook, the skill, the daemon, and the filesystem run for real
 * .why  = a clone screen that `clone say` can never read cannot be forced on the
 *         real rhachet on demand
 * .real = skills/git.pull.watch/git.pull.watch.rhachet.real.integration.test.ts
 */
jest.setTimeout(400_000);

const SERIAL = 'a1a1a1a1-0000-4000-8000-00000000000a';
const SERIAL_OTHER = 'c3c3c3c3-0000-4000-8000-00000000000c';
const HOOK = path.join(__dirname, 'stop.git-pull-watch-owed.sh');

describe('stop.git-pull-watch-owed.sh', () => {
  given('[case1] a clone whose screen clone say refuses, for good', () => {
    const scene = genWatchTestScene({
      slug: 'watch-prompt',
      repos: ['surf-demo'],
      store: {},
      env: { GIT_PULL_WATCH_HELD_NAMED_TICKS: '2' },
    });
    scene.setStore((store) => {
      store.clones[scene.roots['surf-demo']!] = [
        {
          serial: SERIAL,
          slug: 'mechanic',
          reachState: 'LIVE',
          say: 'withheld',
        },
      ];
      store.github.prs['ehmpathy/surf-demo#1220'] = {
        state: 'open',
        merged: false,
        headSha: 'sha-1220',
        closedBy: null,
      };
      store.github.checks['sha-1220'] = [];
    });
    afterAll(() => scene.stopAllDaemons());

    // the held alerts of this clone, as the daemon wrote them
    const getOwed = (): { tries: number; cause?: string; text: string }[] => {
      const outboxes = fs
        .readdirSync(scene.getStateRoot())
        .map((dir) => path.join(scene.getStateRoot(), dir, 'outbox'))
        .filter((dir) => fs.existsSync(dir));
      return outboxes.flatMap((dir) =>
        fs
          .readdirSync(dir)
          // an entry mid-write is a `<entry>.tmp.<pid>.<n>` file beside it; only whole entries count
          .filter(
            (name) =>
              name.includes(`.clone=${SERIAL}.`) && name.endsWith('.json'),
          )
          .map((name) =>
            JSON.parse(fs.readFileSync(path.join(dir, name), 'utf-8')),
          ),
      );
    };
    const runHook = (serial: string | null) =>
      scene.runScript({
        path: HOOK,
        args: [],
        root: scene.roots['surf-demo']!,
        serial,
      });

    when('[t0] a peer comments, and the daemon cannot say it', () => {
      const result = useThen('the alert waits, named', async () => {
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1220', '--mode', 'apply'],
          root: scene.roots['surf-demo']!,
          serial: SERIAL,
        });
        await scene.waitForPrimed();
        scene.setStore((store) => {
          store.github.issueComments['ehmpathy/surf-demo#1220'] = [
            {
              id: 901,
              body: 'so where are we at?',
              user: { login: 'surfer-kai', type: 'User' },
              html_url:
                'https://github.com/ehmpathy/surf-demo/pull/1220#issuecomment-901',
            },
          ];
        });
        await waitForWatch({
          label: 'alert held past the named bound',
          check: () => getOwed().some((one) => one.tries >= 2),
          scene,
        });
        const listedTree = scene.runSkill({
          verb: 'get',
          args: [],
          root: scene.roots['surf-demo']!,
          serial: null,
        });
        const listedJson = JSON.parse(
          scene.runSkill({
            verb: 'get',
            args: ['--output', 'json'],
            root: scene.roots['surf-demo']!,
            serial: null,
          }).stdout,
        );
        return { held: getOwed(), listedTree, listedJson };
      });
      then('the held alert carries the refusal cause', () => {
        expect(result.held).toHaveLength(1);
        expect(result.held[0]!.cause).toEqual('the say was withheld');
      });
      then('get names the held count, its ticks, and its cause', () => {
        expect(result.listedTree.stdout).toMatch(
          /· 1 held, \d+ ticks: the say was withheld/,
        );
        expect(result.listedTree.stdout).toContain(
          'the clone hears it at its next stop',
        );
        // the cure block alone: the tree above it carries ticks and times that vary per run
        const cure = result.listedTree.stdout.slice(
          result.listedTree.stdout.indexOf('🥥'),
        );
        expect(cure).toContain('🥥 did you know?');
        expect(scene.asMasked(cure)).toMatchSnapshot();
        const watch = result.listedJson.daemons[0].watches[0];
        expect(watch.held).toEqual(1);
        expect(watch.heldTicks).toBeGreaterThanOrEqual(2);
        expect(watch.heldCause).toEqual('the say was withheld');
      });
    });

    when('[t1] a stop in another clone, or a session with no serial', () => {
      const result = useThen('the hook runs', async () => ({
        none: runHook(null),
        other: runHook(SERIAL_OTHER),
        owed: getOwed(),
      }));
      then('it says naught, exits 0, and the alert still waits', () => {
        expect(result.none.status).toEqual(0);
        expect(result.none.stdout).toEqual('');
        expect(result.none.stderr).toEqual('');
        expect(result.other.status).toEqual(0);
        expect(result.other.stdout).toEqual('');
        expect(result.other.stderr).toEqual('');
        expect(result.owed).toHaveLength(1);
      });
    });

    when('[t2] the next stop in the refused clone', () => {
      const result = useThen('the hook prints the owed alert', async () => {
        const hook = runHook(SERIAL);
        const owedAfter = getOwed();
        // a few more ticks: the daemon must not revive what the hook cleared
        await scene.waitForDaemonTicks({ ticks: 3 });
        return { hook, owedAfter, owedLater: getOwed() };
      });
      then(
        'it exits 2 and prints the alert once on both streams, with why it waited',
        () => {
          expect(result.hook.status).toEqual(2);
          expect(result.hook.stdout).toEqual(result.hook.stderr);
          expect(result.hook.stderr).toContain('so where are we at?');
          expect(
            result.hook.stderr.split('so where are we at?').length - 1,
          ).toEqual(1);
          expect(result.hook.stderr).toMatch(
            /held \d+ ticks; clone say refused: the say was withheld/,
          );
          expect(
            scene
              .asMasked(result.hook.stderr)
              .replace(/held \d+ ticks/, 'held <n> ticks'),
          ).toMatchSnapshot();
        },
      );
      then('the alert is cleared, and stays cleared', () => {
        expect(result.owedAfter).toHaveLength(0);
        expect(result.owedLater).toHaveLength(0);
      });
    });

    when('[t3] the stop after that', () => {
      const result = useThen('the hook runs', async () => runHook(SERIAL));
      then(
        'it says naught and exits 0: each alert prints once, a stop never loops',
        () => {
          expect(result.status).toEqual(0);
          expect(result.stdout).toEqual('');
          expect(result.stderr).toEqual('');
        },
      );
    });
  });

  given('[case2] an owed alert the hook cannot reach', () => {
    // .what = a temp HOME whose outbox has one owed alert of SERIAL, written by hand
    const genOwedHome = () => {
      const home = genTempDir({ slug: 'watch-owed-fault' });
      const keyDir = path.join(
        home,
        '.rhachet/storage/repo=ehmpathy/role=mechanic/skill=git.pull.watch/v=surf',
      );
      const outbox = path.join(keyDir, 'outbox');
      fs.mkdirSync(outbox, { recursive: true });
      const entry = path.join(
        outbox,
        `pr1220.clone=${SERIAL}.1700000000.1.1.json`,
      );
      fs.writeFileSync(
        entry,
        JSON.stringify({
          tries: 1,
          cause: 'the say was withheld',
          text: '🐚 pr watch\n   └─ so where are we at?',
        }),
      );
      return { home, keyDir, entry };
    };
    const runHookAt = (input: { hook: string; home: string }) => {
      const result = spawnSync('bash', [input.hook], {
        encoding: 'utf-8', // node api param name
        env: {
          ...process.env,
          HOME: input.home,
          RHACHET_CLONE_SERIAL: SERIAL,
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return {
        status: result.status,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    };

    when('[t0] the watch skill beside the hook will not load', () => {
      then(
        'it names the load fault, exits 0, and the alert still waits',
        () => {
          const { home, entry } = genOwedHome();
          const hookDir = path.join(home, 'hooks');
          fs.mkdirSync(hookDir, { recursive: true });
          const hookCopy = path.join(hookDir, 'stop.git-pull-watch-owed.sh');
          fs.copyFileSync(HOOK, hookCopy);
          const result = runHookAt({ hook: hookCopy, home });
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: stop.git-pull-watch-owed.sh could not load',
          );
          expect(result.stdout).toContain('owed pr-watch alerts wait');
          expect(result.stdout).toContain('🥥 did you know?');
          expect(result.stderr).toEqual(result.stdout);
          expect(fs.existsSync(entry)).toBe(true);
          // the copy's package root is the physical dir above $HOME/hooks
          expect(result.stdout).not.toContain('../');
          expect(
            result.stdout
              .split(fs.realpathSync(path.dirname(home)))
              .join('<pkg>'),
          ).toMatchSnapshot();
        },
      );
    });

    when('[t1] another taker owns the key lock past the wait', () => {
      then('it names the busy lock, exits 0, and the alert still waits', () => {
        const { home, keyDir, entry } = genOwedHome();
        // a lock whose owner is this live test process: never reaped as stale
        const lock = path.join(keyDir, 'daemon.lock');
        fs.mkdirSync(lock);
        fs.writeFileSync(path.join(lock, 'owner'), `${process.pid}\n`);
        const result = runHookAt({ hook: HOOK, home });
        expect(result.status).toEqual(0);
        expect(result.stdout).toEqual(result.stderr);
        expect(result.stderr).toContain(
          'alerts wait for you under vsurf; its lock is busy, so the next stop brings them',
        );
        expect(result.stderr).not.toContain('so where are we at?');
        expect(fs.existsSync(entry)).toBe(true);
        expect(result.stderr).toMatchSnapshot();
      });
    });

    // .why = the entry is cleared only once its text reached both streams; an entry whose text
    //        cannot be read must stay for the next stop, never be deleted after a blank print
    when('[t2] the owed entry carries no readable text', () => {
      then(
        'it names the fault on both streams, exits 0, and the entry stays',
        () => {
          const { home, entry } = genOwedHome();
          fs.writeFileSync(
            entry,
            JSON.stringify({
              tries: 1,
              cause: 'the say was withheld',
              text: '',
            }),
          );
          const result = runHookAt({ hook: HOOK, home });
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: stop.git-pull-watch-owed.sh could not read the owed alert',
          );
          expect(result.stdout).toContain(
            'it stays in the outbox for the next stop',
          );
          expect(result.stderr).toEqual(result.stdout);
          expect(fs.existsSync(entry)).toBe(true);
          expect(result.stdout.split(home).join('$HOME')).toMatchSnapshot();
        },
      );
    });
  });
});

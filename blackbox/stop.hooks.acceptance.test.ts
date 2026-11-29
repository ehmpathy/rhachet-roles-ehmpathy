import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genTestDir, invokeHook } from './.test/invokeHook';

/**
 * .what = acceptance tests for the two mechanic Stop hooks, run from the linked role on a
 *         real Stop payload
 * .why  = a Stop hook decides whether a seat idles: exit 2 keeps the clone at the stop until
 *         it reads what the hook printed. `stop.git-pull-watch-owed` is the only door for an
 *         alert `clone say` refused (vision case=6 [t3]), so its block, its once-only print,
 *         and its release on the next stop must survive the road claude code runs it from.
 *         the daemon, lock, and refusal faults are proven in
 *         stop.git-pull-watch-owed.integration.test.ts
 * .note = HOME points at a temp dir, so the hooks read a box with only what each case
 *         seeds and never see the runner's own pr-watch records
 */
const STOP_PAYLOAD = JSON.stringify({
  session_id: 'surf-session-0001',
  transcript_path: '/tmp/surf-session-0001.jsonl',
  hook_event_name: 'Stop',
  stop_hook_active: false,
});

describe('the mechanic Stop hooks, via the linked role', () => {
  given('[case1] a clone with one pr-watch alert the daemon tried to say and was refused', () => {
    const serial = 'a1a1a1a1-0000-4000-8000-0000000000ae';
    const scene = useBeforeAll(async () => {
      const dir = await genTestDir({ slug: 'stop-hooks-acceptance-owed' });
      const home = genTempDir({ slug: 'stop-hooks-home-owed', git: false });

      // the key dir of the linked skill, as its own operations name it
      const ops = path.join(
        dir,
        '.agent/repo=ehmpathy/role=mechanic/skills/git.pull.watch/git.pull.watch.operations.sh',
      );
      const keyDir = spawnSync(
        'bash',
        ['-c', 'source "$1" && get_watch_key_dir "$(get_watch_key)"', '_', ops],
        { encoding: 'utf-8', env: { ...process.env, HOME: home } },
      ).stdout.trim();

      // one owed alert, as the daemon writes it after a refused say
      const outbox = path.join(keyDir, 'outbox');
      fs.mkdirSync(outbox, { recursive: true });
      const entry = path.join(
        outbox,
        `ehmpathy.surf-demo.pr=1220.clone=${serial}.1700000000.4242.17.json`,
      );
      fs.writeFileSync(
        entry,
        JSON.stringify({
          tries: 3,
          cause: 'the say was withheld',
          text: [
            '🐚 pr watch: ehmpathy/surf-demo#1220',
            '   └─ surfer-kai commented: so where are we at?',
          ].join('\n'),
        }),
      );
      return { dir, home, entry };
    });

    when('[t0] the clone stops', () => {
      const result = useThen('the stop hook runs', async () =>
        invokeHook({
          hookName: 'stop.git-pull-watch-owed.sh',
          stdin: STOP_PAYLOAD,
          cwd: scene.dir,
          env: { HOME: scene.home, RHACHET_CLONE_SERIAL: serial },
        }),
      );
      then('it exits 2, so the clone reads the alert before it idles', () => {
        expect(result.code).toBe(2);
      });
      then('it prints the alert, marked with why it waited', () => {
        expect(result.stdout).toContain(
          '🐚 pr watch: ehmpathy/surf-demo#1220 (held 3 ticks; clone say refused: the say was withheld)',
        );
        expect(result.stdout).toContain('surfer-kai commented: so where are we at?');
        expect(result.stdout).toMatchSnapshot();
      });
      then('stderr carries the same block as stdout, word for word', () => {
        expect(result.stderr).toEqual(result.stdout);
      });
      then('it clears the alert, so it prints once', () => {
        expect(fs.existsSync(scene.entry)).toBe(false);
      });
    });

    when('[t1] the clone stops again, with naught new owed', () => {
      const result = useThen('the stop hook runs again', async () =>
        invokeHook({
          hookName: 'stop.git-pull-watch-owed.sh',
          stdin: STOP_PAYLOAD,
          cwd: scene.dir,
          env: { HOME: scene.home, RHACHET_CLONE_SERIAL: serial },
        }),
      );
      then('it exits 0 and says naught, so a stop never loops', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toEqual('');
      });
    });

    when('[t2] a peer clone on the same box stops', () => {
      const result = useThen('the stop hook runs for the peer', async () =>
        invokeHook({
          hookName: 'stop.git-pull-watch-owed.sh',
          stdin: STOP_PAYLOAD,
          cwd: scene.dir,
          env: {
            HOME: scene.home,
            RHACHET_CLONE_SERIAL: 'c3c3c3c3-0000-4000-8000-0000000000af',
          },
        }),
      );
      then('it exits 0 and says naught: an alert reaches only its own clone', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toEqual('');
      });
    });
  });

  given('[case2] a session that is not an enrolled clone', () => {
    const scene = useBeforeAll(async () => ({
      dir: await genTestDir({ slug: 'stop-hooks-acceptance-human' }),
      home: genTempDir({ slug: 'stop-hooks-home-human', git: false }),
    }));

    when('[t0] the session stops', () => {
      const result = useThen('the stop hook runs', async () =>
        invokeHook({
          hookName: 'stop.git-pull-watch-owed.sh',
          stdin: STOP_PAYLOAD,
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
  });

  given('[case3] a repo with no local package patch', () => {
    const scene = useBeforeAll(async () => ({
      dir: await genTestDir({ slug: 'stop-hooks-acceptance-patch' }),
    }));

    when('[t0] the clone stops', () => {
      const result = useThen('the patch stop hook runs', async () =>
        invokeHook({
          hookName: 'stop.git-package-patch.sh',
          stdin: STOP_PAYLOAD,
          cwd: scene.dir,
        }),
      );
      then('it exits 0 and says naught: the stop is never blocked', () => {
        expect(result.code).toBe(0);
        expect(result.stdout).toEqual('');
        expect(result.stderr).toEqual('');
      });
    });
  });

  given('[case4] a repo whose patch entry names a patch file that is absent', () => {
    const scene = useBeforeAll(async () => {
      const dir = await genTestDir({ slug: 'stop-hooks-acceptance-patch-unbacked' });
      fs.writeFileSync(
        path.join(dir, 'package.json'),
        JSON.stringify(
          {
            name: 'surf-shop',
            version: '0.0.0',
            pnpm: {
              patchedDependencies: {
                'is-odd@3.0.1': 'patches/is-odd@3.0.1.patch',
              },
            },
          },
          null,
          2,
        ),
      );
      return { dir };
    });

    when('[t0] the clone stops', () => {
      const result = useThen('the patch stop hook runs', async () =>
        invokeHook({
          hookName: 'stop.git-package-patch.sh',
          stdin: STOP_PAYLOAD,
          cwd: scene.dir,
        }),
      );
      then('it exits 0, so the stop is never blocked', () => {
        expect(result.code).toBe(0);
      });
      then('it nudges the clone to repair the patch, with the command', () => {
        expect(result.stdout).toContain('is-odd@3.0.1: unbacked');
        expect(result.stdout).toContain('rhx git.package.patch');
      });
      then('the nudge matches snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});

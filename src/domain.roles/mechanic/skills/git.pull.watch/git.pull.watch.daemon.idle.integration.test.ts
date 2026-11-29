import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

import { genWatchTestScene } from './__test_utils__/genWatchTestScene';

/**
 * .what = an idle tick of the pr-watch daemon: one with no pr due to read
 * .why  = the daemon ticks every minute for as long as a watch lives; a tick
 *         that reads naught must cost near naught, or a quiet pr taxes the box
 */
/**
 * .mock = github (`gh`), the clone registry (`rhachet`), and the keyrack read
 *         answer from genWatchTestScene stub bins; the daemon and the
 *         filesystem run for real
 * .why  = an idle tick is a property of the daemon alone; the stubs only let
 *         it watch a pr with no network
 * .real = git.pull.watch.rhachet.real.integration.test.ts
 */
jest.setTimeout(240_000);

// the idle window is two ticks of about 2s each under the start wrappers; the next read
// must sit past it with room to spare
const WINDOW_MARGIN_SECONDS = 12;

const SERIAL = 'b2b2b2b2-0000-4000-8000-00000000000b';

// the programs a tick may start by bare name; each is wrapped to log its start
const WRAPPED = [
  'date',
  'dirname',
  'basename',
  'mkdir',
  'cat',
  'mv',
  'rm',
  'jq',
  'sort',
  'sed',
  'paste',
  'awk',
  'sleep',
  'mktemp',
  'tr',
  'head',
  'tail',
  'cut',
  'wc',
  'grep',
  'timeout',
  'setsid',
  'ls',
  'find',
  'stat',
  'touch',
  'mkfifo',
  'env',
];

describe('git.pull.watch.daemon.sh', () => {
  given('[case1] one quiet pr, its poll gap grown past a tick', () => {
    const scene = genWatchTestScene({
      slug: 'watch-idle',
      repos: ['surf-demo'],
      store: {},
      // the daemon defaults: a quiet pr's gap grows to its cap, the clone probe rests
      env: {
        GIT_PULL_WATCH_POLL_MAX_SECONDS: '1800',
        GIT_PULL_WATCH_CLONE_PROBE_SECONDS: '300',
      },
    });
    const home = scene.getStateRoot().split('/.rhachet')[0]!;
    const fakeBin = path.join(home, '.fakestore', 'bin');
    const startLog = path.join(home, '.fakestore', 'starts.log');
    const root = scene.roots['surf-demo']!;

    // log each start of a wrapped program, then run the real one
    for (const tool of WRAPPED) {
      const real = spawnSync('bash', ['-c', `command -v ${tool}`], {
        encoding: 'utf-8',
      }).stdout.trim();
      if (!real) continue;
      fs.writeFileSync(
        path.join(fakeBin, tool),
        `#!/bin/bash\necho "${tool}" >> "${startLog}"\nexec "${real}" "$@"\n`,
        { mode: 0o755 },
      );
    }
    // the stub rhachet sits under the repo root, called by its path: wrap it in place
    const rhachetBin = path.join(root, 'node_modules', '.bin', 'rhachet');
    fs.renameSync(rhachetBin, `${rhachetBin}.real`);
    fs.writeFileSync(
      rhachetBin,
      `#!/bin/bash\necho "rhachet $1 $2" >> "${startLog}"\nexec "${rhachetBin}.real" "$@"\n`,
      { mode: 0o755 },
    );

    scene.setStore((store) => {
      store.clones[root] = [
        { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
      ];
      store.github.prs['ehmpathy/surf-demo#1230'] = {
        state: 'open',
        merged: false,
        headSha: 'sha-1230',
        closedBy: null,
      };
      store.github.checks['sha-1230'] = [];
    });
    afterAll(() => scene.stopAllDaemons());

    // the pr's next read, as the daemon wrote it: epoch seconds, or null before the first read
    const getPollNextEpoch = (): number | null => {
      const found = spawnSync(
        'find',
        [path.join(home, '.rhachet'), '-path', '*pr=1230/poll.next'],
        { encoding: 'utf-8' },
      ).stdout.trim();
      if (!found) return null;
      const text = fs.readFileSync(found.split('\n')[0]!, 'utf-8').trim();
      return /^[0-9]+$/.test(text) ? Number(text) : null;
    };

    // wait until the pr's next read sits at least `seconds` ahead of now
    const waitForPollGapAhead = async (input: {
      seconds: number;
    }): Promise<void> => {
      const deadline = Date.now() + 180_000;
      while (Date.now() < deadline) {
        const next = getPollNextEpoch();
        if (next !== null && next - Date.now() / 1000 >= input.seconds) return;
        await scene.waitForDaemonTicks({ ticks: 1 });
      }
      throw new Error(
        `the poll gap never grew past ${input.seconds}s; last poll.next=${getPollNextEpoch()}`,
      );
    };

    when('[t0] the daemon ticks with no pr due', () => {
      const result = useThen('two idle ticks run', async () => {
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1230', '--mode', 'apply'],
          root,
          serial: SERIAL,
        });
        await scene.waitForPrimed();
        // quiet reads double the gap: 2, 4, 8, 16 s; the window opens only once the
        // next read sits well past it, so every tick in the window is idle
        await waitForPollGapAhead({ seconds: WINDOW_MARGIN_SECONDS });
        const ghBefore = scene.getGhCalls().length;
        fs.writeFileSync(startLog, '');
        await scene.waitForDaemonTicks({ ticks: 2 });
        const starts = fs
          .readFileSync(startLog, 'utf-8')
          .split('\n')
          .filter(Boolean);
        return { ghReads: scene.getGhCalls().length - ghBefore, starts };
      });
      then('no pr was read in the window', () => {
        expect(result.ghReads).toEqual(0);
      });
      then('the ticks start no node process: the clone probe rests', () => {
        expect(
          result.starts.filter((one) => one.startsWith('rhachet')),
        ).toEqual([]);
      });
      then('the ticks start no clock, nap, or path tool', () => {
        expect(
          result.starts.filter((one) =>
            [
              'date',
              'sleep',
              'dirname',
              'basename',
              'mkdir',
              'cat',
              'mktemp',
            ].includes(one),
          ),
        ).toEqual([]);
      });
    });
  });
});

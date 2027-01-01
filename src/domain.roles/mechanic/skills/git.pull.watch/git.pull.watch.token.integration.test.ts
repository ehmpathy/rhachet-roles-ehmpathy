import * as fs from 'fs';
import * as path from 'path';
import { given, then, useThen, when } from 'test-fns';

import { genWatchTestScene } from './.test.utils/genWatchTestScene';
import { waitForWatch } from './.test.utils/waitForWatch';

/**
 * .what = the daemon takes its github token from the `--auth as-ehmpath` walk
 *         (keyrack, then the box's ehmpath robot gh login), once, and holds it: it
 *         walks only at a due read with no token held, and again only when github
 *         says the one held is stale: a 401, or a 404 to the held robot login
 * .why  = each walk births node and gh processes; at one per tick, an idle daemon
 *         births ~1,440 a day for a token that rarely changes (S1). a keyrack token
 *         github refuses falls to the robot login, so the watch does not pause (S8)
 */
/**
 * .mock = github (`gh api`, `gh auth token`), the clone registry and keyrack
 *         (`rhachet`) from genWatchTestScene stub bins on PATH; the skill, the daemon,
 *         the #1663 walk, and the filesystem run for real
 * .why  = a token rotation mid-life and a locked keyrack at boot cannot be forced
 *         on the real keyrack on demand, and each keyrack call must be counted
 * .real = git.pull.watch.rhachet.real.integration.test.ts (the real keyrack read),
 *         keyrack.operations.walk.real.integration.test.ts (the real walk)
 */
jest.setTimeout(300_000);

const SERIAL = 'a1a1a1a1-0000-4000-8000-00000000000a';
const REPO = 'ehmpathy/surf-demo';
const LOGIN_TOKEN = 'gho_fake_robot_login';

describe('git.pull.watch token', () => {
  given('[case1] a daemon with one watch; keyrack grants its token', () => {
    const scene = genWatchTestScene({
      slug: 'watch-token-held',
      repos: ['surf-demo'],
      store: {},
    });
    scene.setStore((store) => {
      store.github.tokenLogin = LOGIN_TOKEN;
      store.clones[scene.roots['surf-demo']!] = [
        { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
      ];
      store.github.prs[`${REPO}#1220`] = {
        state: 'open',
        merged: false,
        headSha: 'sha-1220',
        closedBy: null,
      };
    });
    afterAll(() => scene.stopAllDaemons());
    const setWatch = () =>
      scene.runSkill({
        verb: 'set',
        args: ['--which', '1220', '--mode', 'apply'],
        root: scene.roots['surf-demo']!,
        serial: SERIAL,
      });
    // one walk opens with one bare keyrack get; an unlock and an --owner get follow a miss
    const getWalks = () =>
      scene
        .getKeyrackCalls()
        .filter(
          (call) => call.argv[1] === 'get' && !call.argv.includes('--owner'),
        ).length;

    when('[t0] the watch primes, then many ticks pass', () => {
      const result = useThen('the ticks pass', async () => {
        setWatch();
        await scene.waitForPrimed();
        const walksAtPrime = getWalks();
        const ghAtPrime = scene.getGhCalls().length;
        await scene.waitForDaemonTicks({ ticks: 8 });
        return {
          walksAtPrime,
          walksAfter: getWalks(),
          ghNew: scene.getGhCalls().length - ghAtPrime,
        };
      });
      then('the token was walked once, for the first due read', () => {
        expect(result.walksAtPrime).toEqual(1);
      });
      then('no walk again while github accepts the token', () => {
        expect(result.walksAfter).toEqual(result.walksAtPrime);
      });
      then('github reads go on with the held token', () => {
        expect(result.ghNew).toBeGreaterThan(0);
      });
    });

    when(
      '[t1] github refuses the keyrack token, which keyrack still grants',
      () => {
        const result = useThen('the next read', async () => {
          const walksBefore = getWalks();
          scene.setStore((store) => {
            store.github.tokensRefused = ['ghs_fake_ehmpath_token'];
          });
          // a push: the pr is due at the next tick
          setWatch();
          await waitForWatch({
            label: 'a read with the robot gh login',
            check: () =>
              scene
                .getGhCalls()
                .some(
                  (call) =>
                    call.token === LOGIN_TOKEN &&
                    (call.status === 200 || call.status === 304),
                ),
            scene,
          });
          const walksAtSwap = getWalks();
          await scene.waitForDaemonTicks({ ticks: 6 });
          return {
            walks: walksAtSwap - walksBefore,
            walksAfterSwap: getWalks() - walksAtSwap,
            refused: scene
              .getGhCalls()
              .filter(
                (call) =>
                  call.token === 'ghs_fake_ehmpath_token' &&
                  call.status === 401,
              ).length,
            paused: scene
              .getSays()
              .filter((say) => say.text.includes('paused')),
          };
        });
        then('github refused the held token once', () => {
          expect(result.refused).toEqual(1);
        });
        then('one fresh walk falls to the robot gh login', () => {
          expect(result.walks).toEqual(1);
        });
        then('no pause and no paused note', () => {
          expect(result.paused).toHaveLength(0);
        });
        then('no walk again while github accepts the robot login', () => {
          expect(result.walksAfterSwap).toEqual(0);
        });
      },
    );
  });

  given('[case2] a daemon born while keyrack is locked', () => {
    const scene = genWatchTestScene({
      slug: 'watch-token-locked',
      repos: ['surf-demo'],
      store: { keyrack: 'locked' },
      // a gap that can grow, so a paused tick is seen to wait
      env: { GIT_PULL_WATCH_POLL_MAX_SECONDS: '16' },
    });
    scene.setStore((store) => {
      store.clones[scene.roots['surf-demo']!] = [
        { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
      ];
      store.github.prs[`${REPO}#1220`] = {
        state: 'open',
        merged: false,
        headSha: 'sha-1220',
        closedBy: null,
      };
    });
    afterAll(() => scene.stopAllDaemons());
    const setWatch = () =>
      scene.runSkill({
        verb: 'set',
        args: ['--which', '1220', '--mode', 'apply'],
        root: scene.roots['surf-demo']!,
        serial: SERIAL,
      });
    const getWalks = () =>
      scene
        .getKeyrackCalls()
        .filter(
          (call) => call.argv[1] === 'get' && !call.argv.includes('--owner'),
        ).length;

    when('[t0] the watch is set, and ten ticks pass in the pause', () => {
      const result = useThen('the ticks pass', async () => {
        setWatch();
        await waitForWatch({
          label: 'paused note',
          check: () =>
            scene
              .getSays()
              .some((say) => say.text.includes('github token locked')),
          scene,
        });
        await scene.waitForDaemonTicks({ ticks: 10 });
        return {
          walks: getWalks(),
          unlocks: scene
            .getKeyrackCalls()
            .filter((call) => call.argv[1] === 'unlock').length,
          paused: scene.getSays().filter((say) => say.text.includes('paused')),
          gh: scene.getGhCalls().length,
        };
      });
      then('one paused note names the unlock and the robot login', () => {
        expect(result.paused).toHaveLength(1);
        expect(result.paused[0]!.text).toContain('fix: rhx keyrack unlock');
        expect(result.paused[0]!.text).toContain('gh auth login --with-token');
      });
      then('the walk tries an unlock before it pauses (#1528)', () => {
        expect(result.unlocks).toBeGreaterThan(0);
      });
      then(
        'the token is walked on a doubled gap, not each tick: well under ten walks',
        () => {
          expect(result.walks).toBeLessThanOrEqual(6);
        },
      );
      then('no github read is made with no token', () => {
        expect(result.gh).toEqual(0);
      });
    });

    when('[t1] keyrack unlocks, and a push lands', () => {
      const result = useThen('the pause lifts', async () => {
        scene.setStore((store) => {
          store.keyrack = 'granted';
        });
        setWatch();
        await waitForWatch({
          label: 'a read with the keyrack token',
          check: () =>
            scene
              .getGhCalls()
              .some((call) => call.token === 'ghs_fake_ehmpath_token'),
          scene,
        });
        await scene.waitForPrimed();
        await scene.waitForDaemonTicks({ ticks: 2 });
        return JSON.parse(
          scene.runSkill({
            verb: 'get',
            args: ['--output', 'json'],
            root: scene.roots['surf-demo']!,
            serial: null,
          }).stdout,
        );
      });
      then(
        'the push snaps the gap back: the next tick reads and primes',
        () => {
          expect(result.daemons[0].watches[0].primed).toEqual(true);
        },
      );
      then('the pause has lifted', () => {
        expect(result.daemons[0].paused ?? null).toEqual(null);
      });
    });
  });

  given(
    '[case2c] a paused note the clone has not yet heard, when the pause lifts (#1528)',
    () => {
      const scene = genWatchTestScene({
        slug: 'watch-token-pause-retract',
        repos: ['surf-demo'],
        store: { keyrack: 'locked' },
      });
      scene.setStore((store) => {
        store.clones[scene.roots['surf-demo']!] = [
          // the clone is deaf for now: each note waits in the outbox
          {
            serial: SERIAL,
            slug: 'mechanic',
            reachState: 'LIVE',
            say: 'withheld',
          },
        ];
        store.github.prs[`${REPO}#1220`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1220',
          closedBy: null,
        };
      });
      afterAll(() => scene.stopAllDaemons());
      const getHeldTexts = (): string[] =>
        fs
          .readdirSync(scene.getStateRoot())
          .map((dir) => path.join(scene.getStateRoot(), dir, 'outbox'))
          .filter((dir) => fs.existsSync(dir))
          .flatMap((dir) =>
            fs
              .readdirSync(dir)
              // only whole entries: the daemon stages each at `<entry>.json.tmp.*`
              .filter((name) => name.endsWith('.json'))
              .map(
                (name) =>
                  JSON.parse(fs.readFileSync(path.join(dir, name), 'utf-8'))
                    .text as string,
              ),
          );
      const setWatch = () =>
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1220', '--mode', 'apply'],
          root: scene.roots['surf-demo']!,
          serial: SERIAL,
        });

      when('[t0] the watch is set while keyrack is locked', () => {
        const result = useThen('the paused note waits', async () => {
          setWatch();
          await waitForWatch({
            label: 'a held paused note',
            check: () =>
              getHeldTexts().some((text) =>
                text.includes('github token locked'),
              ),
            scene,
          });
          return { held: getHeldTexts() };
        });
        then('the paused note waits in the outbox', () => {
          expect(
            result.held.filter((text) => text.includes('github token locked')),
          ).toHaveLength(1);
        });
      });

      when('[t1] keyrack unlocks, and the pause lifts', () => {
        const result = useThen('the read primes', async () => {
          scene.setStore((store) => {
            store.keyrack = 'granted';
          });
          setWatch();
          await scene.waitForPrimed();
          await scene.waitForDaemonTicks({ ticks: 2 });
          return { held: getHeldTexts() };
        });
        then(
          'the stale paused note is dropped, never told as a live fault',
          () => {
            expect(
              result.held.filter((text) =>
                text.includes('github token locked'),
              ),
            ).toHaveLength(0);
          },
        );
      });
    },
  );

  given(
    '[case2b] a daemon paused long at the production poll cap; keyrack unlocks',
    () => {
      /**
       * .why = the paused note promises two resumes: within the cap on its own, and
       *        at once via the `set` it names. at the scene's 1s cap both look the same;
       *        at the production cap (30 min) only the `set` is prompt, so this case
       *        proves the command the note gives a human who will not wait
       */
      const scene = genWatchTestScene({
        slug: 'watch-token-locked-prodcap',
        repos: ['surf-demo'],
        store: { keyrack: 'locked' },
        env: { GIT_PULL_WATCH_POLL_MAX_SECONDS: '1800' },
      });
      scene.setStore((store) => {
        store.clones[scene.roots['surf-demo']!] = [
          { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
        ];
        store.github.prs[`${REPO}#1220`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1220',
          closedBy: null,
        };
      });
      afterAll(() => scene.stopAllDaemons());
      const setWatch = () =>
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1220', '--mode', 'apply'],
          root: scene.roots['surf-demo']!,
          serial: SERIAL,
        });
      const getWalksDone = () =>
        scene
          .getKeyrackCalls()
          .filter(
            (call) => call.argv[1] === 'get' && call.argv.includes('--owner'),
          ).length;
      const getKeyrackGhReads = () =>
        scene
          .getGhCalls()
          .filter((call) => call.token === 'ghs_fake_ehmpath_token').length;
      const getTicks = () =>
        Number(
          fs.readFileSync(
            path.join(
              scene.getAllWatchRecords()[0]!.path,
              '..',
              '..',
              'daemon.ticks',
            ),
            'utf-8',
          ),
        );

      when(
        '[t0] the pause lasts until its gap has doubled four times, then keyrack unlocks',
        () => {
          const result = useThen('ticks pass after the unlock', async () => {
            setWatch();
            // a locked walk ends with its unlock retry, the `--owner` get; a grant before
            // that get lands would be read by the walk in flight, not the next one
            await waitForWatch({
              label: 'five paused walks done, so the gap has grown',
              check: () => getWalksDone() >= 5,
              timeoutMs: 120_000,
              scene,
            });
            scene.setStore((store) => {
              store.keyrack = 'granted';
            });
            await scene.waitForDaemonTicks({ ticks: 3 });
            return { ghReads: getKeyrackGhReads() };
          });
          then(
            'the grown gap holds: three ticks pass with no read, as the note bounds it by the cap',
            () => {
              expect(result.ghReads).toEqual(0);
            },
          );
        },
      );

      when('[t1] the human runs the set the paused note names', () => {
        const result = useThen('the set runs', async () => {
          const ticksBefore = getTicks();
          setWatch();
          await waitForWatch({
            label: 'a read with the keyrack token',
            check: () => getKeyrackGhReads() > 0,
            scene,
          });
          return { ticks: getTicks() - ticksBefore };
        });
        then('the read lands within two ticks, not at the 30 min cap', () => {
          expect(result.ticks).toBeLessThanOrEqual(2);
        });
      });
    },
  );

  given(
    '[case3] a private pr the robot gh login cannot see; the keyrack token lapses, then is unlocked again',
    () => {
      const scene = genWatchTestScene({
        slug: 'watch-token-login-404',
        repos: ['surf-demo'],
        store: {},
      });
      scene.setStore((store) => {
        store.github.tokenLogin = LOGIN_TOKEN;
        store.clones[scene.roots['surf-demo']!] = [
          { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
        ];
        store.github.prs[`${REPO}#1230`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1230',
          closedBy: null,
        };
        store.github.prsHiddenFromLogin = [`${REPO}#1230`];
      });
      afterAll(() => scene.stopAllDaemons());
      const setWatch = () =>
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1230', '--mode', 'apply'],
          root: scene.roots['surf-demo']!,
          serial: SERIAL,
        });
      const getSaysGone = () =>
        scene.getSays().filter((say) => say.text.includes('#1230 answers 404'));

      when(
        '[t0] the keyrack token lapses mid-life, and the robot login takes over',
        () => {
          const result = useThen('the watch ends', async () => {
            setWatch();
            await scene.waitForPrimed();
            scene.setStore((store) => {
              store.github.token = 'ghs_fake_ehmpath_token_next_hour';
              store.keyrack = 'locked';
            });
            // a push: the pr is due at the next tick
            setWatch();
            await waitForWatch({
              label: 'the #1230 watch leaves',
              check: () => scene.getAllWatchRecords().length === 0,
              scene,
            });
            return { gone: getSaysGone() };
          });
          then(
            'one note names the robot gh login and puts the keyrack unlock before the rewatch',
            () => {
              expect(result.gone).toHaveLength(1);
              expect(result.gone[0]!.text).toContain(
                "answers 404 to the box's robot gh login",
              );
              expect(result.gone[0]!.text).toContain(
                '1. unlock: rhx keyrack unlock --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN',
              );
              expect(result.gone[0]!.text).toContain(
                '2. rewatch: rhx git.pull.watch set --which 1230 --mode apply',
              );
              expect(scene.asMasked(result.gone[0]!.text)).toMatchSnapshot();
            },
          );
        },
      );

      when(
        '[t1] the keyrack token is unlocked, and the clone rewatches as the note says',
        () => {
          const result = useThen('the rewatch is served', async () => {
            const walksBefore = scene
              .getKeyrackCalls()
              .filter(
                (call) =>
                  call.argv[1] === 'get' && !call.argv.includes('--owner'),
              ).length;
            scene.setStore((store) => {
              store.keyrack = 'granted';
            });
            setWatch();
            await waitForWatch({
              label: 'a keyrack read of #1230',
              check: () =>
                scene
                  .getGhCalls()
                  .some(
                    (call) =>
                      call.token === 'ghs_fake_ehmpath_token_next_hour' &&
                      call.status === 200,
                  ),
              scene,
            });
            await scene.waitForPrimed();
            await scene.waitForDaemonTicks({ ticks: 4 });
            return {
              records: scene.getAllWatchRecords(),
              gone: getSaysGone(),
              walks:
                scene
                  .getKeyrackCalls()
                  .filter(
                    (call) =>
                      call.argv[1] === 'get' && !call.argv.includes('--owner'),
                  ).length - walksBefore,
            };
          });
          then(
            'the watch stands and primes: the held robot login was dropped for the keyrack token',
            () => {
              expect(result.records).toHaveLength(1);
              expect(result.records[0]!.record.ended ?? null).toEqual(null);
            },
          );
          then('no second 404 note', () => {
            expect(result.gone).toHaveLength(1);
          });
          then('one fresh walk did it, and no walk after', () => {
            expect(result.walks).toEqual(1);
          });
        },
      );
    },
  );

  given(
    '[case4] a paused daemon whose first read after the unlock answers 404',
    () => {
      const scene = genWatchTestScene({
        slug: 'watch-token-pause-404',
        repos: ['surf-demo'],
        store: { keyrack: 'locked' },
      });
      scene.setStore((store) => {
        store.clones[scene.roots['surf-demo']!] = [
          { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
        ];
        store.github.prs[`${REPO}#1240`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1240',
          closedBy: null,
        };
      });
      afterAll(() => scene.stopAllDaemons());
      const getPausedMarks = () =>
        fs
          .readdirSync(scene.getStateRoot())
          .filter((name) => name.startsWith('v='))
          .filter((name) =>
            fs.existsSync(
              path.join(scene.getStateRoot(), name, 'daemon.paused'),
            ),
          );

      when('[t0] the unlock lands, and the pr is gone', () => {
        const result = useThen('the watch ends', async () => {
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1240', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await waitForWatch({
            label: 'paused',
            check: () => getPausedMarks().length > 0,
            scene,
          });
          scene.setStore((store) => {
            store.keyrack = 'granted';
            store.github.faultByPr = { [`${REPO}#1240`]: 'notfound' };
          });
          // a push: the pr is due at the next tick
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1240', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await waitForWatch({
            label: 'the #1240 watch leaves',
            check: () => scene.getAllWatchRecords().length === 0,
            scene,
          });
          return { paused: getPausedMarks() };
        });
        then('the pause lifts: a 404 proves github accepts the token', () => {
          expect(result.paused).toEqual([]);
        });
      });
    },
  );

  given(
    '[case6] keyrack pays no token; the box gh is logged in as the ehmpath robot',
    () => {
      const scene = genWatchTestScene({
        slug: 'watch-token-login',
        repos: ['surf-demo'],
        store: { keyrack: 'locked' },
      });
      scene.setStore((store) => {
        store.github.tokenLogin = LOGIN_TOKEN;
        store.clones[scene.roots['surf-demo']!] = [
          { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
        ];
        store.github.prs[`${REPO}#1220`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1220',
          closedBy: null,
        };
      });
      afterAll(() => scene.stopAllDaemons());
      // the `gh auth token` reads alone, apart from the walk's graphql viewer asks
      const getLoginReads = () =>
        scene.getGhAuthCalls().filter((call) => call.argv[0] === 'auth');
      const getDaemonLog = (): string =>
        fs
          .readdirSync(scene.getStateRoot())
          .filter((name) => name.startsWith('v='))
          .map((name) => path.join(scene.getStateRoot(), name, 'daemon.log'))
          .filter((log) => fs.existsSync(log))
          .map((log) => fs.readFileSync(log, 'utf-8'))
          .join('\n');

      when('[t0] the watch is set, and ticks pass', () => {
        const result = useThen('the watch reads', async () => {
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1220', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await scene.waitForPrimed();
          await scene.waitForDaemonTicks({ ticks: 4 });
          return {
            reads: scene.getGhCalls(),
            logins: getLoginReads(),
            paused: scene
              .getSays()
              .filter((say) => say.text.includes('paused')),
            log: getDaemonLog(),
          };
        });
        then(
          'github is read with the robot gh login, and the watch primes',
          () => {
            expect(result.reads.length).toBeGreaterThan(0);
            expect(
              result.reads.every((call) => call.token === LOGIN_TOKEN),
            ).toBe(true);
            expect(
              result.reads.some(
                (call) => call.status === 200 || call.status === 304,
              ),
            ).toBe(true);
          },
        );
        then('the login is read once and held, not once per tick', () => {
          expect(result.logins).toHaveLength(1);
        });
        then('no pause and no paused note', () => {
          expect(result.paused).toHaveLength(0);
        });
        then('the log names the spot', () => {
          expect(result.log).toContain(
            "token: the box's ehmpath robot gh login (keyrack paid naught)",
          );
        });
      });

      when('[t0b] the clone watches a pr that answers 404 to the login', () => {
        const result = useThen('its watch ends', async () => {
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1221', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await waitForWatch({
            label: 'the 404 note',
            check: () =>
              scene
                .getSays()
                .some((say) => say.text.includes('#1221 answers 404')),
            scene,
          });
          return {
            note: scene
              .getSays()
              .find((say) => say.text.includes('#1221 answers 404'))!.text,
          };
        });
        then(
          'the note names the robot gh login, the unlock, and the rewatch',
          () => {
            expect(result.note).toContain(
              "answers 404 to the box's robot gh login",
            );
            expect(result.note).toContain('rhx keyrack unlock');
            expect(result.note).toContain(
              'rhx git.pull.watch set --which 1221 --mode apply',
            );
            expect(scene.asMasked(result.note)).toMatchSnapshot();
          },
        );
      });

      when('[t1] keyrack grants its token to a fresh daemon', () => {
        const result = useThen('the next daemon reads', async () => {
          scene.stopAllDaemons();
          scene.setStore((store) => {
            store.keyrack = 'granted';
          });
          const loginsBefore = getLoginReads().length;
          const readsBefore = scene.getGhCalls().length;
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1220', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await waitForWatch({
            label: 'a read with the keyrack token',
            check: () =>
              scene
                .getGhCalls()
                .slice(readsBefore)
                .some((call) => call.token === 'ghs_fake_ehmpath_token'),
            scene,
          });
          await scene.waitForDaemonTicks({ ticks: 2 });
          return {
            reads: scene.getGhCalls().slice(readsBefore),
            loginsNew: getLoginReads().length - loginsBefore,
          };
        });
        then('the keyrack token wins: every read uses it', () => {
          expect(
            result.reads.every(
              (call) => call.token === 'ghs_fake_ehmpath_token',
            ),
          ).toBe(true);
        });
        then('the gh login is not read at all', () => {
          expect(result.loginsNew).toEqual(0);
        });
      });
    },
  );

  given(
    '[case7] keyrack pays no token; the box gh is logged in as a person, not the robot',
    () => {
      const scene = genWatchTestScene({
        slug: 'watch-token-person',
        repos: ['surf-demo'],
        store: { keyrack: 'locked' },
      });
      scene.setStore((store) => {
        store.github.tokenLogin = 'gho_fake_person_login';
        store.github.loginOfTokenLogin = 'kai-surfer';
        store.clones[scene.roots['surf-demo']!] = [
          { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
        ];
        store.github.prs[`${REPO}#1220`] = {
          state: 'open',
          merged: false,
          headSha: 'sha-1220',
          closedBy: null,
        };
      });
      afterAll(() => scene.stopAllDaemons());

      when('[t0] the watch is set', () => {
        const result = useThen('the daemon pauses', async () => {
          scene.runSkill({
            verb: 'set',
            args: ['--which', '1220', '--mode', 'apply'],
            root: scene.roots['surf-demo']!,
            serial: SERIAL,
          });
          await waitForWatch({
            label: 'paused note',
            check: () =>
              scene
                .getSays()
                .some((say) => say.text.includes('github token locked')),
            scene,
          });
          return { reads: scene.getGhCalls() };
        });
        then("no github read ever carries the person's login", () => {
          expect(
            result.reads.filter(
              (call) => call.token === 'gho_fake_person_login',
            ),
          ).toEqual([]);
        });
      });
    },
  );
});

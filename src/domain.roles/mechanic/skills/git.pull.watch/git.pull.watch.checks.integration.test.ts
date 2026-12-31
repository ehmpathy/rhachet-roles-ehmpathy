import { given, then, useThen, when } from 'test-fns';

import { genWatchTestScene } from './.test.utils/genWatchTestScene';
import { waitForWatch } from './.test.utils/waitForWatch';

/**
 * .what = a check-runs read that github refuses (403) costs the checks alone (#1947):
 *         reviews and comments are still watched, and the clone is told once what is
 *         not, and why
 * .why  = a token whose grant lacks `checks: read` once blinded the whole tick: every
 *         read of the pr was held, so a review or a comment never reached the clone
 * .mock = github (`gh api`), the clone registry and keyrack (`rhachet`) from
 *         genWatchTestScene stub bins on PATH; the skill, the daemon, and the
 *         filesystem run for real
 * .why  = a grant that lacks one permission cannot be set on the real app on demand
 * .real = git.pull.watch.github.real.integration.test.ts (the real github reads)
 */
jest.setTimeout(300_000);

const SERIAL = 'a1a1a1a1-0000-4000-8000-0000000000c1';
const REPO = 'ehmpathy/surf-demo';
const PR = `${REPO}#1950`;

// a primed watch alerts on any new id, whatever its time; no snapshot holds this stamp
const STAMP_AFTER_PRIME = new Date(Date.now() + 60_000).toJSON();

describe('git.pull.watch checks refused', () => {
  given('[case1] a pr whose check-runs read github refuses with a 403', () => {
    const scene = genWatchTestScene({
      slug: 'watch-checks-refused',
      repos: ['surf-demo'],
      store: {},
    });
    scene.setStore((store) => {
      store.clones[scene.roots['surf-demo']!] = [
        { serial: SERIAL, slug: 'mechanic', reachState: 'LIVE' },
      ];
      store.github.prs[PR] = {
        state: 'open',
        merged: false,
        headSha: 'sha-1950',
        closedBy: null,
      };
      store.github.headsForbidden = ['sha-1950'];
    });
    afterAll(() => scene.stopAllDaemons());
    const getSaysUnwatched = () =>
      scene
        .getSays()
        .filter((say) => say.text.includes('#1950 checks not watched'));

    when('[t0] the watch is set, and ticks pass', () => {
      const result = useThen('the watch primes', async () => {
        scene.runSkill({
          verb: 'set',
          args: ['--which', '1950', '--mode', 'apply'],
          root: scene.roots['surf-demo']!,
          serial: SERIAL,
        });
        await scene.waitForPrimed();
        await waitForWatch({
          label: 'the checks-unwatched note',
          check: () => getSaysUnwatched().length > 0,
          scene,
        });
        await scene.waitForDaemonTicks({ ticks: 4 });
        return { unwatched: getSaysUnwatched() };
      });
      then('the watch primes: the refusal held no other read', () => {
        expect(scene.getAllWatchRecords()[0]!.record.primed).toEqual(true);
      });
      then('one note, told once, names what is not watched and why', () => {
        expect(result.unwatched).toHaveLength(1);
        expect(result.unwatched[0]!.text).toContain(
          'reviews and comments still are',
        );
        expect(result.unwatched[0]!.text).toContain(
          'Resource not accessible by integration',
        );
        expect(result.unwatched[0]!.text).toContain('checks: read');
        expect(scene.asMasked(result.unwatched[0]!.text)).toMatchSnapshot();
      });
    });

    when('[t1] a comment lands while the checks stay refused', () => {
      const result = useThen('the comment alert', async () => {
        scene.setStore((store) => {
          store.github.issueComments[PR] = [
            {
              id: 9501,
              body: 'cowabunga, one more wave to check',
              user: { login: 'kai-surfer', type: 'User' },
              html_url: 'https://github.com/ehmpathy/surf-demo/pull/1950#c9501',
              created_at: STAMP_AFTER_PRIME,
            },
          ];
        });
        await waitForWatch({
          label: 'the comment alert',
          check: () =>
            scene
              .getSays()
              .some((say) => say.text.includes('one more wave to check')),
          scene,
        });
        return { unwatched: getSaysUnwatched() };
      });
      then('the comment reaches the clone', () => {
        expect(
          scene
            .getSays()
            .some((say) => say.text.includes('one more wave to check')),
        ).toBe(true);
      });
      then('the checks note is not told again', () => {
        expect(result.unwatched).toHaveLength(1);
      });
    });

    when('[t2] the grant lands, and a check fails', () => {
      const result = useThen('the ci alert', async () => {
        scene.setStore((store) => {
          store.github.headsForbidden = [];
          store.github.checks['sha-1950'] = [
            {
              id: 19501,
              name: 'test-integration',
              status: 'completed',
              conclusion: 'failure',
              html_url: 'https://github.com/ehmpathy/surf-demo/runs/19501',
              completed_at: STAMP_AFTER_PRIME,
            },
          ];
        });
        await waitForWatch({
          label: 'the ci failure alert',
          check: () =>
            scene
              .getSays()
              .some((say) => say.text.includes('test-integration')),
          scene,
        });
        await scene.waitForDaemonTicks({ ticks: 1 });
        return { told: scene.getAllWatchRecords()[0]!.record };
      });
      then('the failed check reaches the clone', () => {
        expect(
          scene.getSays().some((say) => say.text.includes('test-integration')),
        ).toBe(true);
      });
      then('the told mark clears, so a later refusal is told again', () => {
        expect(result.told.checksUnwatchedTold).toEqual(false);
      });
    });
  });
});

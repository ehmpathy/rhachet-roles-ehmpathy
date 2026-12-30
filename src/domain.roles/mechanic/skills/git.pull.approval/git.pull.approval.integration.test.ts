import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for git.pull.approval.del
 * .why  = prove the contract: plan by default; apply asks the approver again,
 *         dismisses, and reads back DISMISSED before it says so; a rerun is a
 *         no-op; a github refusal names the login, the status, and github's words
 *
 * .mock = the `gh` cli is a PATH stub (a stateful node executable over a json ledger)
 *         and `node_modules/.bin/rhachet` is a stub keyrack that hands back a fixed token
 * .why  = a refusal, and a dismissal github accepts yet never lands, cannot be put
 *         onto a live pull on demand; the stub counts every write, which proves
 *         "no write" claims. a live dismissal per ci run would drop a real approval
 * .real = no live dismissal has run yet; the first real use is that proof
 */
describe('git.pull.approval.del', () => {
  const LOGIN_SELF = 'ehm-seaturtle';
  const LOGIN_HUMAN = 'reef-keeper';
  const REPO = 'ehmpathy/surf-demo';
  const SHA_OLD = 'a1b2c3da1b2c3da1b2c3da1b2c3da1b2c3da1b2c';
  const SHA_NEW = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed';

  /**
   * .what = the stub gh: a node executable over a json ledger
   */
  const FAKE_GH = String.raw`#!/usr/bin/env node
const fs = require('fs');
const ledgerPath = process.env.FAKE_GH_LEDGER;
const logPath = process.env.FAKE_GH_LOG;
const argv = process.argv.slice(2);
fs.appendFileSync(logPath, JSON.stringify({ argv }) + '\n');
const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'));
const save = () => fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
const out = (v) => { process.stdout.write(JSON.stringify(v)); process.exit(0); };
const notFound = () => { process.stderr.write('gh: Not Found (HTTP 404)\n'); process.exit(1); };
if (argv[0] === 'auth' && argv[1] === 'token') process.exit(1);
if (argv[0] !== 'api') { process.stderr.write('stub gh: only api\n'); process.exit(1); }
if (argv[1] === 'graphql') {
  if (argv.includes('--jq')) { process.stdout.write(ledger.loginSelf + '\n'); process.exit(0); }
  out({ data: { viewer: { login: ledger.loginSelf } } });
}
const methodAt = argv.indexOf('--method');
const method = methodAt >= 0 ? argv[methodAt + 1] : 'GET';
const endpoint = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--method' && all[i - 1] !== '-f' && a !== '-f')[0];
const field = (name) => { const at = argv.findIndex((a, i) => argv[i - 1] === '-f' && a.startsWith(name + '=')); return at >= 0 ? argv[at].slice(name.length + 1) : null; };
const base = 'repos/' + ledger.repo + '/';
if (!endpoint.startsWith(base)) notFound();
const rest = endpoint.slice(base.length).split('/');
if (rest[0] !== 'pulls' || String(ledger.pr.number) !== rest[1]) notFound();
const view = (r) => ({ id: r.id, user: { login: r.login, type: r.type }, state: r.state, submitted_at: r.submitted_at, commit_id: r.commit_id });
if (rest.length === 2 && method === 'GET') out({ number: ledger.pr.number, user: { login: ledger.pr.author }, state: 'open', title: 'feat(lessons): book a surf lesson' });
// a reviews list of a shape no parse expects: brokenReviews
if (rest[2] === 'reviews' && rest.length === 3 && method === 'GET' && ledger.brokenReviews) out([{ id: 1, user: 'not-an-object', state: 'APPROVED' }]);
if (rest[2] === 'reviews' && rest.length === 3 && method === 'GET') out(ledger.reviews.map(view));
if (rest[2] === 'reviews' && rest.length === 4 && method === 'GET') {
  const r = ledger.reviews.find((x) => String(x.id) === rest[3]);
  if (!r) notFound();
  out(view(r));
}
if (rest[2] === 'requested_reviewers' && method === 'POST') {
  if (ledger.refuseRequest) { process.stderr.write(ledger.refuseRequest + '\n'); process.exit(1); }
  ledger.requested.push(field('reviewers[]'));
  save();
  out({ requested_reviewers: ledger.requested.map((login) => ({ login })) });
}
if (rest[2] === 'reviews' && rest[4] === 'dismissals' && method === 'PUT') {
  if (ledger.refuseDismiss) { process.stderr.write(ledger.refuseDismiss + '\n'); process.exit(1); }
  const r = ledger.reviews.find((x) => String(x.id) === rest[3]);
  if (!r) notFound();
  if (field('event') !== 'DISMISS') { process.stderr.write('gh: event must be DISMISS (HTTP 422)\n'); process.exit(1); }
  // a dismissal github answers yet never lands: dropDismiss
  if (!ledger.dropDismiss) { r.state = 'DISMISSED'; r.message = field('message'); }
  save();
  out(view(r));
}
process.stderr.write('stub gh: no route for ' + method + ' ' + endpoint + '\n');
process.exit(1);
`;

  /**
   * .what = the stub keyrack: hands back a fixed token
   */
  const FAKE_RHACHET = `#!/bin/bash
if [[ "$2" == "get" ]]; then
  printf '{"grant":{"key":{"secret":"%s"}}}' "fake-token"
  exit 0
fi
[[ "$2" == "unlock" ]] && exit 1
exit 2
`;

  type Review = {
    id: number;
    login: string;
    type: 'User' | 'Bot';
    state: 'APPROVED' | 'CHANGES_REQUESTED' | 'DISMISSED' | 'COMMENTED';
    submitted_at: string;
    commit_id: string;
    message?: string | null;
  };
  type Ledger = {
    repo: string;
    loginSelf: string;
    pr: { number: number; author: string };
    reviews: Review[];
    requested: string[];
    refuseDismiss: string | null;
    refuseRequest: string | null;
    dropDismiss: boolean;
    brokenReviews: boolean;
  };

  const REVIEW_APPROVED: Review = {
    id: 9001,
    login: LOGIN_HUMAN,
    type: 'User',
    state: 'APPROVED',
    submitted_at: '[time:1]',
    commit_id: SHA_OLD,
  };

  /**
   * .what = the scene input every case starts from
   * .why  = each case spreads this and overrides only what it varies
   */
  const SCENE_BARE: {
    reviews: Review[];
    author: string;
    ledger: Partial<Ledger>;
  } = {
    reviews: [REVIEW_APPROVED],
    author: LOGIN_SELF,
    ledger: {},
  };

  /**
   * .what = a hermetic temp repo with the stub gh, the stub keyrack, and a ledger
   */
  const genScene = (input: typeof SCENE_BARE) => {
    const tempDir = genTempDir({ slug: 'git-pull-approval-test', git: true });
    const home = genTempDir({ slug: 'git-pull-approval-home', git: false });

    // the home org: one clone under ~/git/ehmpathy/ with an ehmpathy origin
    const gitDir = path.join(home, 'git', 'ehmpathy', 'clone', '.git');
    fs.mkdirSync(gitDir, { recursive: true });
    fs.writeFileSync(
      path.join(gitDir, 'config'),
      `[remote "origin"]\n\turl = git@github.com:${REPO}.git\n`,
    );
    spawnSync(
      'git',
      ['remote', 'add', 'origin', `git@github.com:${REPO}.git`],
      { cwd: tempDir },
    );

    // stub bins
    const fakeBin = path.join(tempDir, '.fakebin');
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.writeFileSync(path.join(fakeBin, 'gh'), FAKE_GH);
    fs.chmodSync(path.join(fakeBin, 'gh'), '755');
    const nodeBin = path.join(tempDir, 'node_modules', '.bin');
    fs.mkdirSync(nodeBin, { recursive: true });
    fs.writeFileSync(path.join(nodeBin, 'rhachet'), FAKE_RHACHET);
    fs.chmodSync(path.join(nodeBin, 'rhachet'), '755');

    // the ledger
    const ledgerDir = path.join(tempDir, '.fakegh');
    fs.mkdirSync(ledgerDir, { recursive: true });
    const ledgerPath = path.join(ledgerDir, 'ledger.json');
    const logPath = path.join(ledgerDir, 'log.jsonl');
    const ledger: Ledger = {
      repo: REPO,
      loginSelf: LOGIN_SELF,
      pr: { number: 7, author: input.author },
      reviews: input.reviews,
      requested: [],
      refuseDismiss: null,
      refuseRequest: null,
      dropDismiss: false,
      brokenReviews: false,
      ...input.ledger,
    };
    fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
    fs.writeFileSync(logPath, '');

    const run = (args: string[]) => {
      const {
        EHMPATHY_SEATURTLE_GITHUB_TOKEN: _a,
        GH_TOKEN: _b,
        GITHUB_TOKEN: _c,
        ...envBase
      } = process.env;
      const result = spawnSync(
        'bash',
        [path.join(__dirname, 'git.pull.approval.del.sh'), ...args],
        {
          cwd: tempDir,
          encoding: 'utf-8',
          input: '',
          env: {
            ...envBase,
            HOME: home,
            PATH: `${fakeBin}:${process.env.PATH}`,
            FAKE_GH_LEDGER: ledgerPath,
            FAKE_GH_LOG: logPath,
          },
        },
      );
      return {
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
        exitCode: result.status ?? 1,
      };
    };
    const getLedger = (): Ledger =>
      JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'));
    const getWrites = (): string[][] =>
      fs
        .readFileSync(logPath, 'utf-8')
        .split('\n')
        .filter((line) => line.length > 0)
        .map((line) => JSON.parse(line).argv as string[])
        .filter(
          (argv) =>
            argv[1] !== 'graphql' &&
            ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
              argv[argv.indexOf('--method') + 1] ?? '',
            ),
        );
    return { run, getLedger, getWrites };
  };

  const WHY = 'the schema migration landed after the review';

  given('[case1] one approval stands on the pull', () => {
    when('[t0] del runs with no --mode', () => {
      const result = useThen('it previews', () => {
        const scene = genScene(SCENE_BARE);
        return { ...scene.run(['--which', '7', '--why', WHY]), scene };
      });
      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });
      then('it names the approval it would drop and writes naught', () => {
        expect(result.stdout).toContain(
          'review 9001 by @reef-keeper on a1b2c3d',
        );
        expect(result.stdout).toContain('would drop 1 approval (plan)');
        expect(result.scene.getWrites()).toEqual([]);
        expect(result.scene.getLedger().reviews[0]!.state).toBe('APPROVED');
      });
      then('the plan matches the snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] del runs with --mode apply', () => {
      const result = useThen('it drops the approval', () => {
        const scene = genScene(SCENE_BARE);
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });
      then('github reads the review back as DISMISSED, with the why', () => {
        const review = result.scene.getLedger().reviews[0]!;
        expect(review.state).toBe('DISMISSED');
        expect(review.message).toBe(`🐢 ${WHY}`);
      });
      then('it asks the approver to look again', () => {
        expect(result.scene.getLedger().requested).toEqual([LOGIN_HUMAN]);
      });
      then('it says dropped only after the read back', () => {
        expect(result.stdout).toContain(
          'dropped 1 approval, read back DISMISSED',
        );
      });
      then('the apply matches the snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] del runs with --mode apply twice', () => {
      const result = useThen('the second run converges', () => {
        const scene = genScene(SCENE_BARE);
        scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']);
        const writesAfterFirst = scene.getWrites().length;
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
          writesAfterFirst,
        };
      });
      then('the second run exits 0 as a no-op and writes naught', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('no approval stands — no-op');
        expect(result.scene.getWrites().length).toBe(result.writesAfterFirst);
      });
    });
  });

  given('[case2] github refuses the dismissal', () => {
    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it fails loud', () => {
        const scene = genScene({
          ...SCENE_BARE,
          ledger: {
            refuseDismiss:
              'gh: Resource not accessible by integration (HTTP 403)',
          },
        });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it exits 2', () => {
        expect(result.exitCode).toBe(2);
      });
      then('it names the login, the status, and what github said', () => {
        expect(result.stdout).toContain(
          'ConstraintError: github refused the dismissal of review 9001',
        );
        expect(result.stdout).toContain(`login: ${LOGIN_SELF}`);
        expect(result.stdout).toContain('status: 403');
        expect(result.stdout).toContain(
          'github: gh: Resource not accessible by integration (HTTP 403)',
        );
        expect(result.stderr).toContain('status: 403');
      });
      then(
        'its cure is a human on the pull page, never a rerun as-human',
        () => {
          // a human login is refused on a pull a robot opened, so that rerun leads nowhere
          expect(result.stdout).toContain(
            "a human with write dismisses it, on the pull's own page",
          );
          expect(result.stdout).toContain('/pull/7#pullrequestreview-9001');
          expect(result.stdout).not.toContain('--auth as-human');
        },
      );
      then('it never reports the approval as dropped', () => {
        expect(result.stdout).not.toContain('read back DISMISSED');
        expect(result.scene.getLedger().reviews[0]!.state).toBe('APPROVED');
      });
      then('the refusal matches the snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given(
    '[case3] github accepts the dismissal, yet the review never changes',
    () => {
      when('[t0] del runs with --mode apply', () => {
        const result = useThen('it fails as a malfunction', () => {
          const scene = genScene({
            ...SCENE_BARE,
            ledger: { dropDismiss: true },
          });
          return {
            ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
            scene,
          };
        });
        then('it exits 1 and names what it read back', () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            'MalfunctionError: review 9001 by @reef-keeper reads back APPROVED after the dismissal',
          );
        });
        then('it never reports the approval as dropped', () => {
          expect(result.stdout).not.toContain('read back DISMISSED');
        });
      });
    },
  );

  given('[case4] github refuses the ask to review again', () => {
    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it fails loud before any dismissal', () => {
        const scene = genScene({
          ...SCENE_BARE,
          ledger: {
            refuseRequest:
              'gh: Reviews may only be requested from collaborators (HTTP 422)',
          },
        });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it exits 2 and names the login and status', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(`login: ${LOGIN_SELF}`);
        expect(result.stdout).toContain('status: 422');
      });
      then(
        'its cure is a human on the pull page, never a rerun as-human',
        () => {
          expect(result.stdout).toContain(
            "a human with write asks @reef-keeper to review, on the pull's own page",
          );
          expect(result.stdout).toContain('/pull/7');
          expect(result.stdout).not.toContain('--auth as-human');
        },
      );
      then('the approval stays whole, so a rerun starts clean', () => {
        expect(result.scene.getLedger().reviews[0]!.state).toBe('APPROVED');
      });
    });
  });

  given('[case5] approvals that do not stand, and a bot approval', () => {
    const reviews: Review[] = [
      // the same approver asked for changes since: no approval stands for them
      REVIEW_APPROVED,
      {
        ...REVIEW_APPROVED,
        id: 9002,
        state: 'CHANGES_REQUESTED',
        submitted_at: '[time:2]',
        commit_id: SHA_NEW,
      },
      // a comment never moves a stand
      {
        ...REVIEW_APPROVED,
        id: 9003,
        login: 'tide-warden',
        submitted_at: '[time:1]',
      },
      {
        ...REVIEW_APPROVED,
        id: 9004,
        login: 'tide-warden',
        state: 'COMMENTED',
        submitted_at: '[time:2]',
      },
      // a bot approval stands, yet a bot is never asked again
      {
        ...REVIEW_APPROVED,
        id: 9005,
        login: 'reef-review[bot]',
        type: 'Bot',
        submitted_at: '[time:3]',
      },
    ];

    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it drops only what stands', () => {
        const scene = genScene({ ...SCENE_BARE, reviews });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it drops the two that stand, and leaves the rest', () => {
        expect(result.exitCode).toBe(0);
        const statusById = Object.fromEntries(
          result.scene.getLedger().reviews.map((r) => [r.id, r.state]),
        );
        expect(statusById).toEqual({
          9001: 'APPROVED',
          9002: 'CHANGES_REQUESTED',
          9003: 'DISMISSED',
          9004: 'COMMENTED',
          9005: 'DISMISSED',
        });
      });
      then('it asks only the human again', () => {
        expect(result.scene.getLedger().requested).toEqual(['tide-warden']);
      });
    });

    when('[t1] del runs with --who for one approver', () => {
      const result = useThen('it drops only that approver', () => {
        const scene = genScene({ ...SCENE_BARE, reviews });
        return {
          ...scene.run([
            '--which',
            '7',
            '--why',
            WHY,
            '--who',
            'tide-warden',
            '--mode',
            'apply',
          ]),
          scene,
        };
      });
      then('only that approval is dismissed', () => {
        expect(result.exitCode).toBe(0);
        const dismissed = result.scene
          .getLedger()
          .reviews.filter((r) => r.state === 'DISMISSED')
          .map((r) => r.id);
        expect(dismissed).toEqual([9003]);
      });
    });
  });

  given('[case6] a pull another login opened', () => {
    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it refuses', () => {
        const scene = genScene({ ...SCENE_BARE, author: LOGIN_HUMAN });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it exits 2, names the author, and writes naught', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          `${REPO}#7 was opened by ${LOGIN_HUMAN}, not by ${LOGIN_SELF}`,
        );
        expect(result.scene.getWrites()).toEqual([]);
      });
    });
  });

  given('[case6b] a pull the app bot opened, while the robot user acts', () => {
    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it drops the approval', () => {
        const scene = genScene({
          ...SCENE_BARE,
          author: 'ehm-a-seaturtle[bot]',
        });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('the pull reads as the robot own, and the approval drops', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'dropped 1 approval, read back DISMISSED',
        );
        expect(result.scene.getLedger().reviews[0]!.state).toBe('DISMISSED');
      });
    });
  });

  given('[case8] the reviews read returns a shape no parse expects', () => {
    when('[t0] del runs with --mode apply', () => {
      const result = useThen('it halts', () => {
        const scene = genScene({
          ...SCENE_BARE,
          ledger: { brokenReviews: true },
        });
        return {
          ...scene.run(['--which', '7', '--why', WHY, '--mode', 'apply']),
          scene,
        };
      });
      then('it exits 1 as a malfunction, never as a no-op', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          `MalfunctionError: the reviews of ${REPO}#7 could not be read as approvals`,
        );
        expect(result.stdout).not.toContain('no approval stands');
        expect(result.scene.getWrites()).toEqual([]);
      });
    });
  });

  given('[case9] --output json', () => {
    when('[t0] del runs with --mode apply --output json', () => {
      const result = useThen('it prints one json object', () => {
        const scene = genScene(SCENE_BARE);
        return scene.run([
          '--which',
          '7',
          '--why',
          WHY,
          '--mode',
          'apply',
          '--output',
          'json',
        ]);
      });
      then('the object carries the declared shape', () => {
        expect(result.exitCode).toBe(0);
        expect(JSON.parse(result.stdout)).toEqual({
          mode: 'apply',
          verdict: 'dropped 1 approval, read back DISMISSED',
          target: `${REPO}#7`,
          why: `🐢 ${WHY}`,
          approvals: [
            {
              id: 9001,
              login: LOGIN_HUMAN,
              commit_id: SHA_OLD,
              requestable: true,
              rerequested: true,
              verdict: 'dismissed, read back DISMISSED',
            },
          ],
        });
      });
    });
  });

  given('[case7] no --why', () => {
    when('[t0] del runs', () => {
      const result = useThen('it refuses before any gh call', () => {
        const scene = genScene(SCENE_BARE);
        return { ...scene.run(['--which', '7', '--mode', 'apply']), scene };
      });
      then('it exits 2 and names the flag', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--why is required');
        expect(result.scene.getWrites()).toEqual([]);
      });
    });
  });
});

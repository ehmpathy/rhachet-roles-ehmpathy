import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

/**
 * .what = integration tests for git.commit.push.sh
 * .why = verify standalone push + pr findsert works correctly with all guards and output modes
 *
 * .mock = three external command boundaries are stubbed in the hermetic temp repo:
 *         the `git` push subcommand, the `gh` cli (pr list/create/whoami), and the
 *         `rhachet` keyrack communicator (via the `fakeRhachet` fixture param).
 * .why  = these tests run in a throwaway temp git repo with NO real remote, NO
 *         github network/auth, and NO way to force a real keyrack outage. the whole
 *         point of this suite is the keyrack-failure fallback and the un-gated
 *         push→PR-open sequence — behaviors that CANNOT be driven with real
 *         git-remote / gh / keyrack. per rule.forbid.integration.mocks, these fakes
 *         are the "clearly unavoidable" exception: they stub only the unreachable
 *         boundaries so the skill's own decision logic runs for real. every NON-push
 *         git call execs the REAL /usr/bin/git, so the local commit/log/rev-parse
 *         the skill relies on are unfaked.
 * .real = the real gh (its no-credential refusal, run through is_gh_auth_failure),
 *         the real keyrack (its absent-key refusal), and the real git remote are
 *         called in `external.contracts.integration.test.ts`; each fake here stands
 *         in ONLY for a state those services cannot be driven into on demand.
 *         individual fakes are marked `.mock` at their site.
 */
describe('git.commit.push.sh', () => {
  const pushScriptPath = path.join(__dirname, 'git.commit.push.sh');
  const setScriptPath = path.join(__dirname, 'git.commit.set.sh');

  // a test run inside an enrolled clone inherits its serial, and a push then
  // sets a real pr watch; the snapshots pin the not-enrolled path of every run
  // note: a case that needs an enrolled clone passes its own serial in env
  beforeAll(() => {
    delete process.env.RHACHET_CLONE_SERIAL;
  });

  // note: happy path tests pass EHMPATHY_SEATURTLE_GITHUB_TOKEN via env
  // keyrack returns env var value if already set, so no real keyrack fetch needed
  // sad path tests use fake HOME to force keyrack errors

  /**
   * .what = replace a real-keyrack `cause:` tail with one stable placeholder
   * .why  = the guide ABOVE the cause is the contract and is deterministic; the
   *         cause itself quotes absolute paths and a rhachet version, so it can
   *         never be snapshot as-is.
   *
   * 🔴 .why a SHARED leaf, never a regex per call site = the three sites that
   *         needed it had drifted — two masked and one did not, and the one
   *         that did not snapshot a per-run temp path. one reader, one shape,
   *         so a fourth caller cannot re-open the gap.
   *
   * ⚠️ .note = this masks the cause; it does NOT make the cause's PRESENCE
   *         deterministic. that is the fixture's job — every caller pins HOME,
   *         so an absent keyrack manifest is a fact of the test rather than of
   *         the machine (rule.require.hermetic-tests).
   */
  const maskKeyrackCause = (stderr: string): string =>
    stderr.replace(/cause:[\s\S]*/, 'cause: <keyrack error, masked>');

  /**
   * .what = helper to set up a temp git repo with optional meter, branch, and commit
   * .why = reduces boilerplate across test cases
   */
  const setupTempRepo = (args: {
    meterState?: {
      uses: number | 'infinite';
      held?: boolean;
      push?: string;
      stage?: string;
    };
    branch?: string;
    commits?: string[];
    commitAuthor?: { name: string; email: string };
    withKeyrack?: boolean;
    fakeRhachet?: string; // shadow node_modules/.bin/rhachet (the keyrack communicator) with this bash body
  }): string => {
    const tempDir = genTempDir({
      slug: 'git-commit-push-test',
      git: true,
      symlink: [{ at: 'node_modules', to: 'node_modules' }],
    });

    // optionally shadow node_modules/.bin/rhachet (the keyrack communicator) with
    // a fake. the helper owns the node_modules symlink, so it owns its stand-in:
    // drop the symlink to the real node_modules and stand up a minimal .bin/rhachet
    // so a keyrack fetch is deterministic (a real rhachet failure emits
    // machine-dependent text that would flake any guide snapshot).
    if (args.fakeRhachet) {
      const nodeModulesLink = path.join(tempDir, 'node_modules');
      fs.rmSync(nodeModulesLink, { recursive: true, force: true });
      const fakeNodeBin = path.join(tempDir, 'node_modules', '.bin');
      fs.mkdirSync(fakeNodeBin, { recursive: true });
      fs.writeFileSync(path.join(fakeNodeBin, 'rhachet'), args.fakeRhachet);
      fs.chmodSync(path.join(fakeNodeBin, 'rhachet'), '755');
    }

    // configure git user
    configureTestGitUser({ cwd: tempDir });

    // setup keyrack fixture
    if (args.withKeyrack !== false) {
      const agentDir = path.join(tempDir, '.agent');
      fs.mkdirSync(agentDir, { recursive: true });
      fs.writeFileSync(
        path.join(agentDir, 'keyrack.yml'),
        `org: ehmpathy
env.all:
  - EHMPATHY_SEATURTLE_GITHUB_TOKEN
env.prod:
  # required for valid schema
`,
      );
    }

    // setup .meter with gitignore
    if (args.meterState) {
      const meterDir = path.join(tempDir, '.meter');
      fs.mkdirSync(meterDir, { recursive: true });
      fs.writeFileSync(
        path.join(meterDir, 'git.commit.uses.jsonc'),
        JSON.stringify(args.meterState, null, 2),
      );
      fs.writeFileSync(path.join(tempDir, '.gitignore'), '.meter/\n.agent/\n');
      spawnSync('git', ['add', '.gitignore'], { cwd: tempDir });
      spawnSync('git', ['commit', '-m', 'setup: gitignore'], {
        cwd: tempDir,
      });
    }

    // create branch if specified
    if (args.branch) {
      spawnSync('git', ['checkout', '-b', args.branch], { cwd: tempDir });
    }

    // create commits
    if (args.commits) {
      const author = args.commitAuthor ?? {
        name: 'Test Human',
        email: 'human@test.com',
      };
      for (const [i, message] of args.commits.entries()) {
        const fileName = `file-${i}.txt`;
        fs.writeFileSync(path.join(tempDir, fileName), `content ${i}`);
        spawnSync('git', ['add', fileName], { cwd: tempDir });
        spawnSync(
          'git',
          [
            'commit',
            `--author=${author.name} <${author.email}>`,
            '-m',
            message,
          ],
          { cwd: tempDir },
        );
      }
    }

    return tempDir;
  };

  /**
   * .what = run git.commit.push in the given temp dir
   * .why = consistent invocation across test cases
   * .note = always excludes EHMPATHY_SEATURTLE_GITHUB_TOKEN from process.env
   *         for deterministic tests; pass explicit token via env if needed
   * .note = always isolates HOME so global blocker does not leak into tests
   * .note = sets up org permission by default (ehmpathy allowed) unless skipOrgSetup
   */
  const runPush = (args: {
    tempDir: string;
    pushArgs: string[];
    env?: Record<string, string>;
    tempHome?: string;
    skipOrgSetup?: boolean;
    // .why = seeds the org meter with bytes that will NOT parse, so the
    //        corrupt branch can be driven. the peer suites
    //        (`git.commit.uses`, `git.commit.operations`) each carry the same
    //        option under this name — one word per concept
    //        (rule.require.ubiqlang).
    orgStateRaw?: string;
    // .why = a copy of this skill beside a stub peer skill, so the push can be
    //        driven against a peer reply the real peer only gives with a live daemon
    pushPath?: string;
  }): { stdout: string; stderr: string; exitCode: number } => {
    // always exclude the token, the clone serial, and the gh stub flag from
    // process.env for deterministic tests: a run inside an enrolled clone must
    // not turn the watch step on, and each test that wants one passes it
    const {
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: _token,
      RHACHET_CLONE_SERIAL: _serial,
      EHMPATH_GH_STUB: _ghStub,
      ...envWithoutToken
    } = process.env;

    // always use isolated HOME so global blocker does not leak into tests
    // note: args.env?.HOME can override isolatedHome, so org state must be set up
    //       in the actual HOME that will be used
    const isolatedHome =
      args.tempHome ?? genTempDir({ slug: 'git-push-home', git: false });
    const effectiveHome = args.env?.HOME ?? isolatedHome;

    // set up org permission by default so org blocker check passes
    if (!args.skipOrgSetup) {
      const orgMeterDir = path.join(
        effectiveHome,
        '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter',
      );
      fs.mkdirSync(orgMeterDir, { recursive: true });
      fs.writeFileSync(
        path.join(orgMeterDir, 'git.commit.uses.org.jsonc'),
        args.orgStateRaw ??
          JSON.stringify({ orgs: { ehmpathy: 'allowed' } }, null, 2),
      );
    }

    // create stub bash alias files to prevent warnings when HOME is fake
    // (user's .bash_aliases sources these from $HOME, which breaks with fake HOME)
    fs.writeFileSync(path.join(effectiveHome, '.bash_aliases.ductwork.sh'), '');
    fs.writeFileSync(path.join(effectiveHome, '.bash_aliases.termwork.sh'), '');

    const result = spawnSync(
      'bash',
      [args.pushPath ?? pushScriptPath, ...args.pushArgs],
      {
        cwd: args.tempDir,
        encoding: 'utf-8' as BufferEncoding,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...envWithoutToken,
          HOME: effectiveHome,
          ...args.env,
        },
      },
    );

    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  given('[case1] plan mode on feature branch', () => {
    when('[t0] branch has commits and meter allows push', () => {
      then('shows tree with push target and pr title', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: first commit'],
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('heres the wave');
        expect(result.stdout).toContain('push: origin/turtle/feature');
        expect(result.stdout).toContain('title: feat: first commit');
        expect(result.stdout).toContain('findsert');
        expect(result.stdout).toContain('push: held');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case2] author guard in apply mode', () => {
    when('[t0] HEAD commit authored by a human (not seaturtle[bot])', () => {
      then('exits with error about author', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: human commit'],
          commitAuthor: { name: 'Test Human', email: 'human@test.com' },
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain(
          'HEAD commit not authored by seaturtle[bot]',
        );
        expect(result.stdout).toContain('git.commit.set');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] author guard skipped in plan mode', () => {
    when('[t0] HEAD commit authored by a human, plan mode', () => {
      then('plan succeeds (guard skipped)', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: human commit'],
          commitAuthor: { name: 'Test Human', email: 'human@test.com' },
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('heres the wave');
        expect(result.stdout).toContain('push: origin/turtle/feature');
      });
    });
  });

  given('[case4] branch guard (main/master)', () => {
    when('[t0] on main branch', () => {
      then('exits with error about main branch', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          commits: ['feat: on main'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        expect(result.stdout).toContain('bummer dude');
        // branch name varies by git config (main vs master)
        expect(result.stdout).toMatch(/cannot push directly to (main|master)/);
        expect(result.stdout).toContain('git checkout -b turtle/');
        // skip snapshot: branch name varies by environment
      });
    });
  });

  given('[case5] no commit grant held', () => {
    when('[t0] no meter state file', () => {
      then('exits with no commit grant held', () => {
        const tempDir = setupTempRepo({
          branch: 'turtle/feature',
          commits: ['feat: no meter'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain('no commit grant held');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] the commit grant was revoked', () => {
      then('exits with no commit grant held', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 0, held: false },
          branch: 'turtle/feature',
          commits: ['feat: blocked push'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain('no commit grant held');

        // the refusal asks the sponsor, never a human alone
        expect(result.stdout).toContain('ask your sponsor to grant one');
        expect(result.stdout).not.toContain('ask your human');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case7] json output plan mode', () => {
    when('[t0] plan mode with --output json', () => {
      then('outputs valid json with planned fields', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: json plan test'],
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan', '--output', 'json'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        const parsed = JSON.parse(result.stdout.trim());
        expect(parsed.status).toBe('planned');
        expect(parsed.push_target).toBe('origin/turtle/feature');
        expect(parsed.pr_title).toBe('feat: json plan test');
        expect(parsed.pr_action).toBe('findsert');
      });
    });

    // a title with a backslash and a quote, or one that opens with a dash, must
    // still yield valid json with the title intact (the escape must not drop it)
    const TITLE_CASES = [
      { label: 'a backslash and a quote', title: 'feat: reef \\ path "kelp"' },
      { label: 'a lead dash', title: '-n feat: dash-led tide' },
    ];
    TITLE_CASES.forEach((thisCase, index) => {
      when(
        `[t${index + 1}] plan mode with --output json, title has ${thisCase.label}`,
        () => {
          then('outputs valid json with the title intact', () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: [thisCase.title],
            });

            // .mock = fake gh cli for token validation (.why/.real: the suite header)
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'plan', '--output', 'json'],
              env: {
                EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            expect(result.exitCode).toBe(0);
            const parsed = JSON.parse(result.stdout.trim());
            expect(parsed.status).toBe('planned');
            expect(parsed.pr_title).toBe(thisCase.title);
            expect(result.stdout).toMatchSnapshot();
          });
        },
      );
    });
  });

  given('[case8] json output error', () => {
    when('[t0] error with --output json', () => {
      then('outputs valid json with error field', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 0, held: false },
          branch: 'turtle/feature',
          commits: ['feat: json error test'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan', '--output', 'json'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        const parsed = JSON.parse(result.stdout.trim());
        expect(parsed.status).toBe('error');
        expect(parsed.error).toContain('no commit grant held');

        // the json refusal carries no fix field
        expect(parsed.fix).toBeUndefined();
        expect(result.stdout.trim()).toEqual(
          '{"status":"error","error":"no commit grant held"}',
        );
      });
    });
  });

  given('[case9] stacked branch pr title', () => {
    when('[t0] branch B created from branch A, both with commits', () => {
      then('pr title is first commit unique to branch B', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 5, held: true },
        });

        // create branch A from main
        spawnSync('git', ['checkout', '-b', 'turtle/branch-a'], {
          cwd: tempDir,
        });

        // commits on branch A
        fs.writeFileSync(path.join(tempDir, 'a1.txt'), 'a1');
        spawnSync('git', ['add', 'a1.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'feat: A1 first on branch-a'], {
          cwd: tempDir,
        });

        fs.writeFileSync(path.join(tempDir, 'a2.txt'), 'a2');
        spawnSync('git', ['add', 'a2.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'feat: A2 second on branch-a'], {
          cwd: tempDir,
        });

        // create branch B from branch A
        spawnSync('git', ['checkout', '-b', 'turtle/branch-b'], {
          cwd: tempDir,
        });

        // commits on branch B
        fs.writeFileSync(path.join(tempDir, 'b1.txt'), 'b1');
        spawnSync('git', ['add', 'b1.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'feat: B1 first on branch-b'], {
          cwd: tempDir,
        });

        fs.writeFileSync(path.join(tempDir, 'b2.txt'), 'b2');
        spawnSync('git', ['add', 'b2.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'feat: B2 second on branch-b'], {
          cwd: tempDir,
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('title: feat: B1 first on branch-b');
        expect(result.stdout).not.toContain('title: feat: A1');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case10] meter not decremented', () => {
    when('[t0] plan mode runs', () => {
      then('uses remain unchanged', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: meter check'],
        });

        runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        const stateFile = path.join(tempDir, '.meter', 'git.commit.uses.jsonc');
        const state = JSON.parse(fs.readFileSync(stateFile, 'utf-8'));
        expect(state.uses).toBe(3);
      });
    });
  });

  given('[case11] pr title fallback', () => {
    when(
      '[t0] branch has no unique commits and --pr-title-fallback is set',
      () => {
        then('uses fallback as pr title', () => {
          const tempDir = setupTempRepo({
            meterState: { uses: 3, held: true },
            branch: 'turtle/feature',
          });

          // .mock = fake gh cli for token validation
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });
          fs.writeFileSync(
            path.join(fakeBinDir, 'gh'),
            `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
          );
          fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

          const result = runPush({
            tempDir,
            pushArgs: [
              '--mode',
              'plan',
              '--output',
              'json',
              '--pr-title-fallback',
              'feat: fallback title',
            ],
            env: {
              EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
              PATH: `${fakeBinDir}:${process.env.PATH}`,
            },
          });

          expect(result.exitCode).toBe(0);
          const parsed = JSON.parse(result.stdout.trim());
          expect(parsed.pr_title).toBe('feat: fallback title');
        });
      },
    );
  });

  given('[case12] keyrack not configured (sad path)', () => {
    when('[t0] no keyrack.yml in repo and no host manifest', () => {
      then('exits with clear message to ask human to configure', () => {
        // relock ehmpath to clear daemon cache
        const relockResult = spawnSync(
          'npx',
          ['rhachet', 'keyrack', 'relock', '--owner', 'ehmpath'],
          {
            encoding: 'utf-8',
            stdio: 'pipe',
          },
        );
        if (relockResult.status !== 0) {
          throw new MalfunctionError('keyrack relock failed', {
            status: relockResult.status,
            stderr: relockResult.stderr,
          });
        }

        // create fake HOME with no keyrack host manifests
        const fakeHome = genTempDir({
          slug: 'fake-home-no-keyrack',
        });

        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: no keyrack config'],
          withKeyrack: false,
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'], // apply mode is where keyrack is fetched
          env: {
            HOME: fakeHome,
          },
        });

        // keyrack errors propagate — no fallback
        expect(result.exitCode).not.toBe(0);
        // stderr has clear actionable message about keyrack
        expect(result.stderr).toContain('keyrack');
        // snapshot both streams — the guide now rides stdout too (the code change
        // added stdout output on this path), so lock both per snapshot-exhaustiveness
        expect(result.stdout).toMatchSnapshot();
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case13] author guard with seaturtle[bot] commit', () => {
    when('[t0] HEAD commit authored by seaturtle[bot], apply mode', () => {
      then('author guard passes (would proceed to push)', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: robot commit'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        // apply mode will pass author guard but fail at git push (no remote)
        // that's expected; we verify it gets past the author guard
        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });

        // should NOT contain the author guard error
        expect(result.stdout).not.toContain(
          'HEAD commit not authored by seaturtle[bot]',
        );
      });
    });
  });

  given('[case14] a depleted grant stays held for push (plan)', () => {
    when('[t0] uses 0, grant held', () => {
      then('plan proceeds and shows push: held', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 0, held: true },
          branch: 'turtle/push-revoke',
          commits: ['feat: prior commit'],
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('push: held');
        expect(result.stdout).not.toContain('revoked');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case14b] a depleted grant stays held for push (apply)', () => {
    // .note = a push rides the commit grant and spends no use. a depletion
    //         keeps the grant held, so the push neither revokes nor rewrites
    //         the meter file (F16)
    when('[t0] uses 0, grant held; the push ships', () => {
      const scene = useThen('the push runs in apply mode', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 0, held: true },
          branch: 'turtle/push-revoke-stage',
          commits: ['feat: revoke keeps stage'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        // .mock = fake gh cli - token validation, pr list (empty), pr create
        // .note = pr list prints NAUGHT, as the real `--jq '.[0].number'` does on
        //         an empty list — a bare "[]" would read as a found pr #[]
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        // .mock = fake git push - returns success; all else runs real git
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });
        const meterAfter = JSON.parse(
          fs.readFileSync(
            path.join(tempDir, '.meter', 'git.commit.uses.jsonc'),
            'utf-8',
          ),
        );
        return { result, meterAfter };
      });

      then('it exits 0', () => {
        expect(scene.result.exitCode).toBe(0);
      });

      then('the tree reports the grant held, no revoke', () => {
        expect(scene.result.stdout).toContain('push: held');
        expect(scene.result.stdout).not.toContain('revoked');
        expect(scene.result.stdout).toMatchSnapshot();
      });

      then('the grant stays held', () => {
        expect(scene.meterAfter.held).toEqual(true);
      });

      then('uses stay as they were', () => {
        expect(scene.meterAfter.uses).toEqual(0);
      });
    });
  });

  given('[case14e] a legacy push block grant (F6, F20)', () => {
    // .note = under the split, push rides the commit grant: a legacy
    //         `push: block` with uses left now pushes. the push names that
    //         change once, so the gain is never silent (vision case=8)
    when('[t0] uses 5, push block; the push ships', () => {
      const result = useThen('the push runs in apply mode', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 5, push: 'block' },
          branch: 'turtle/push-legacy-grant',
          commits: ['feat: legacy grant push'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        // .mock = fake gh cli - token validation, pr list (empty), pr create
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        // .mock = fake git push - returns success; all else runs real git
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        return runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });
      });

      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });

      then('the tree reads the grant as held, with no history note', () => {
        expect(result.stdout).toContain('push: held');
        expect(result.stdout).not.toContain('retired');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case14d] a value flag is the last arg, with no value', () => {
    // .why = a bare `shift 2` (or `"$2"` under `set -u`) died at exit 1 on
    //        bash's own message when the flag was the last arg
    when('[t0] `--mode` is last', () => {
      then('a curated constraint, never a raw shift crash', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/bare-flag',
          commits: ['feat: bare flag'],
        });
        const result = runPush({ tempDir, pushArgs: ['--mode'] });

        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          "✋ ConstraintError: --mode must be 'plan' or 'apply'",
        );
        expect(result.stderr).not.toContain('shift count out of range');
        expect(result.stderr).not.toContain('unbound variable');
        expect(result.stdout).toMatchSnapshot('stdout');
        expect(result.stderr).toMatchSnapshot('stderr');
      });
    });
  });

  given('[case14c] the LOCAL quota file is damaged', () => {
    // .note = raw `jq -r` reads died on jq's own parse error under pipefail —
    //         no class, no file, no fix. the push refuses by name first
    when('[t0] the file is truncated mid-write', () => {
      const result = useThen('the push is attempted', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/damaged-meter',
          commits: ['feat: damaged meter'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });
        fs.writeFileSync(
          path.join(tempDir, '.meter', 'git.commit.uses.jsonc'),
          '{ "uses": 3, "pu',
        );
        return runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: { EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token' },
        });
      });

      then('it exits 1 — a malfunction, not the caller', () => {
        expect(result.exitCode).toBe(1);
      });

      then('it names the class, the file, and the fix, on both streams', () => {
        expect(result.stdout).toContain(
          '💥 MalfunctionError: commit quota file corrupt',
        );
        expect(result.stdout).toContain('git.commit.uses del');
        expect(result.stderr).toContain('💥 MalfunctionError:');
        expect(result.stderr).toContain('git.commit.uses del');
        expect(result.stdout).toMatchSnapshot();
        expect(result.stderr).toMatchSnapshot('stderr');
      });

      then("jq's raw parse error never reaches the human", () => {
        expect(result.stderr).not.toContain('parse error');
      });
    });
  });

  given(
    '[case15] as-ehmpath keyrack locked → guide to as-human (sad path)',
    () => {
      when('[t0] keyrack.yml exists but no host manifest', () => {
        then(
          'the commit is pushed, then a guide names the as-human fallback',
          () => {
            // relock ehmpath to clear daemon cache
            const relockResult = spawnSync(
              'npx',
              ['rhachet', 'keyrack', 'relock', '--owner', 'ehmpath'],
              {
                encoding: 'utf-8',
                stdio: 'pipe',
              },
            );
            if (relockResult.status !== 0) {
              throw new MalfunctionError('keyrack relock failed', {
                status: relockResult.status,
                stderr: relockResult.stderr,
              });
            }

            // create fake HOME with no keyrack host manifests
            const fakeHome = genTempDir({
              slug: 'fake-home-no-keyrack',
            });

            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: locked keyrack test'],
              withKeyrack: true,
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            // .mock = fake git push success so we reach the keyrack step (push is un-gated)
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
              env: {
                HOME: fakeHome,
                PATH: `${fakeBinDir}:${process.env.PATH}`,
                // clear token so keyrack actually tries to fetch
                EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
              },
            });

            // caller must choose: unlock keyrack, or retry as-human
            expect(result.exitCode).toBe(2);
            // the guide surfaces the keyrack failure and the as-human fallback
            expect(result.stderr).toContain('found no ehmpath token');
            expect(result.stderr).toContain(
              'rhx git.commit.push --mode apply --auth as-human',
            );
            // under a fake HOME the keyrack fetch captures no stderr, so the guide
            // is causeless and deterministic — snapshot-stable on both streams. the
            // cause path (a captured keyrack error → a 'cause:' line on stderr) is
            // locked by case38 with a deterministic fake instead.
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case16] keyrack.yml does not declare requested key (sad path)',
    () => {
      when('[t0] keyrack.yml exists but key declaration absent', () => {
        then('exits with clear message about key not declared', () => {
          // relock ehmpath to clear daemon cache
          const relockResult = spawnSync(
            'npx',
            ['rhachet', 'keyrack', 'relock', '--owner', 'ehmpath'],
            {
              encoding: 'utf-8',
              stdio: 'pipe',
            },
          );
          if (relockResult.status !== 0) {
            throw new MalfunctionError('keyrack relock failed', {
              status: relockResult.status,
              stderr: relockResult.stderr,
            });
          }

          // create fake HOME with no keyrack host manifests
          const fakeHome = genTempDir({
            slug: 'fake-home-key-not-declared',
          });

          // setup temp repo with keyrack.yml that declares a DIFFERENT key
          const tempDir = genTempDir({
            slug: 'git-commit-push-test',
            git: true,
            symlink: [{ at: 'node_modules', to: 'node_modules' }],
          });

          // configure git user
          configureTestGitUser({ cwd: tempDir });

          // create keyrack.yml that does NOT include EHMPATHY_SEATURTLE_GITHUB_TOKEN
          const agentDir = path.join(tempDir, '.agent');
          fs.mkdirSync(agentDir, { recursive: true });
          fs.writeFileSync(
            path.join(agentDir, 'keyrack.yml'),
            `org: ehmpathy
env.all:
  - SOME_OTHER_KEY_NOT_THE_GITHUB_TOKEN
env.prod:
  # required for valid schema
`,
          );

          // setup meter
          const meterDir = path.join(tempDir, '.meter');
          fs.mkdirSync(meterDir, { recursive: true });
          fs.writeFileSync(
            path.join(meterDir, 'git.commit.uses.jsonc'),
            JSON.stringify({ uses: 3, held: true }, null, 2),
          );
          fs.writeFileSync(
            path.join(tempDir, '.gitignore'),
            '.meter/\n.agent/\n',
          );
          spawnSync('git', ['add', '.gitignore'], { cwd: tempDir });
          spawnSync('git', ['commit', '-m', 'setup: gitignore'], {
            cwd: tempDir,
          });

          // create branch and commit (as seaturtle[bot] to pass author guard)
          spawnSync('git', ['checkout', '-b', 'turtle/feature'], {
            cwd: tempDir,
          });
          fs.writeFileSync(path.join(tempDir, 'file.txt'), 'content');
          spawnSync('git', ['add', 'file.txt'], { cwd: tempDir });
          spawnSync(
            'git',
            [
              'commit',
              '-m',
              'feat: key not declared test',
              '--author',
              'seaturtle[bot] <seaturtle@ehmpath.com>',
            ],
            { cwd: tempDir },
          );

          // .mock = fake git push success so we reach the keyrack step (push is un-gated)
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });
          fs.writeFileSync(
            path.join(fakeBinDir, 'git'),
            `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
          );
          fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

          const result = runPush({
            tempDir,
            // apply mode is where keyrack is fetched (as-ehmpath, post-push)
            pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
            env: {
              HOME: fakeHome,
              PATH: `${fakeBinDir}:${process.env.PATH}`,
              // clear token so keyrack actually tries to fetch
              EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
            },
          });

          // caller must choose: unlock keyrack, or retry as-human
          expect(result.exitCode).toBe(2);
          // the guide names the keyrack failure and the as-human fallback
          expect(result.stderr).toContain('found no ehmpath token');
          expect(result.stderr).toContain(
            'rhx git.commit.push --mode apply --auth as-human',
          );
          // fake HOME → keyrack fetch captures no stderr → causeless, deterministic
          // guide on both streams (case38 locks the cause path via a fake)
          expect(result.stdout).toMatchSnapshot();
          expect(result.stderr).toMatchSnapshot();
        });
      });
    },
  );

  // .note = the strip's own cases live beside it, in
  //         git/git.attribution.operations.integration.test.ts; case17b below
  //         proves push signs through that one transformer
  given(
    '[case17b] the pr body push opens carries only the seaturtle attribution',
    () => {
      /**
       * .what = the clamp for the pr-body attribution repair (#1165)
       * .why  = the harness writes `Co-Authored-By:` (capital A, capital B) and a
       *         `🤖 Generated with [Claude Code](…)` link line into each commit
       *         body. push copied both onto the public pr: the strip matched
       *         only `Co-authored-by:` and knew no claude line. this case runs
       *         the real push, so a revert of the strip turns it red
       */
      const runPushWithBody = (input: { body: string }) => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, push: 'allow' },
          branch: 'turtle/attribution',
          commits: [input.body],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        const bodyCapturePath = path.join(tempDir, '.pr-body.captured');

        // .mock = fake gh: token check and an empty pr list pass; pr create
        //         writes the --body it received to a file, so the test reads
        //         the exact bytes github would get
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  shift 2
  while [[ $# -gt 0 ]]; do
    if [[ "$1" == "--body" ]]; then printf '%s' "$2" | tee "${bodyCapturePath}" >/dev/null; fi
    shift
  done
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        // .mock = fake git push; every other git call runs the real git
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });
        const bodySent = fs.existsSync(bodyCapturePath)
          ? fs.readFileSync(bodyCapturePath, 'utf-8')
          : null;
        return { result, bodySent };
      };

      when(
        '[t0] the commit body holds the harness claude line and a capitalized trailer',
        () => {
          const out = useThen('push opens the pr', async () =>
            runPushWithBody({
              body: [
                'feat(reef): map the kelp beds',
                '',
                '- adds the kelp bed map',
                '',
                '🤖 Generated with [Claude Code](https://claude.com/claude-code)',
                '',
                'Co-Authored-By: Claude <noreply@anthropic.com>',
                'Co-authored-by: Test Human <human@test.com>',
              ].join('\n'),
            }),
          );

          then('push succeeds and the pr opens', () => {
            expect(out.result.exitCode).toBe(0);
            expect(out.bodySent).not.toBeNull();
          });

          then('the body carries no claude line', () => {
            expect(out.bodySent).not.toMatch(/claude code/i);
            expect(out.bodySent).not.toContain('🤖');
          });

          then(
            'the body carries no co-authored-by trailer, in any case',
            () => {
              expect(out.bodySent).not.toMatch(/co-authored-by/i);
              expect(out.bodySent).not.toContain('noreply@anthropic.com');
              expect(out.bodySent).not.toContain('human@test.com');
            },
          );

          then('the body keeps its own words', () => {
            expect(out.bodySent).toContain('feat(reef): map the kelp beds');
            expect(out.bodySent).toContain('- adds the kelp bed map');
          });

          then('the body ends with exactly one seaturtle footer', () => {
            expect(
              out.bodySent!.endsWith('\n---\n🐢🌊 surfed in by seaturtle[bot]'),
            ).toBe(true);
            expect(
              out.bodySent!.split('surfed in by seaturtle[bot]').length,
            ).toBe(2);
            expect(out.bodySent).toMatchSnapshot();
          });
        },
      );

      when(
        '[t0b] the commit body names co-authored-by in prose, beside a real trailer',
        () => {
          const out = useThen('push opens the pr', async () =>
            runPushWithBody({
              body: [
                'docs(reef): explain the kelp credits',
                '',
                '- explains how Co-authored-by trailers work',
                'Co-authored-by: lines with no email are prose, so they stay',
                '',
                'Co-authored-by: Test Human <human@test.com>',
              ].join('\n'),
            }),
          );

          then('push keeps the prose and strips only the trailer', () => {
            expect(out.result.exitCode).toBe(0);
            expect(out.bodySent).toContain(
              '- explains how Co-authored-by trailers work',
            );
            expect(out.bodySent).toContain(
              'Co-authored-by: lines with no email are prose, so they stay',
            );
            expect(out.bodySent).not.toContain('human@test.com');
            expect(out.bodySent).toMatchSnapshot();
          });
        },
      );

      when(
        '[t1] the commit body already ends with the seaturtle footer',
        () => {
          const out = useThen('push opens the pr', async () =>
            runPushWithBody({
              body: [
                'feat(reef): chart the tide pools',
                '',
                '- adds the tide pool chart',
                '',
                '---',
                '🐢🌊 surfed in by seaturtle[bot]',
              ].join('\n'),
            }),
          );

          then('the footer stands once, never twice', () => {
            expect(out.result.exitCode).toBe(0);
            expect(
              out.bodySent!.split('surfed in by seaturtle[bot]').length,
            ).toBe(2);
            expect(out.bodySent!.split('\n---\n').length).toBe(2);
            expect(out.bodySent).toContain('- adds the tide pool chart');
            expect(out.bodySent).toMatchSnapshot();
          });
        },
      );
    },
  );

  given('[case18] CI watch reminder after successful push', () => {
    when('[t0] push and pr creation succeed', () => {
      then('shows full output with vibey reminder at end', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: test ci reminder'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        // create fake bin dir with mock gh and git
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        // .mock = fake gh cli - returns success for token validation, pr list (empty), and pr create
        // .note = pr list prints naught, as the real `--jq '.[0].number'` does on an
        //         empty list — a bare "[]" read as a found pr #[]
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        // .mock = fake git push - returns success
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  echo "   abc123..def456  HEAD -> turtle/feature"
  exit 0
fi
# pass through to real git for other commands
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('cowabunga');
        expect(result.stdout).toContain('push:');
        expect(result.stdout).toContain('pr:');
        expect(result.stdout).toContain("🌊 now let's ride the release wave");
        expect(result.stdout).toContain('wipeouts');
        expect(result.stdout).toContain('rhx git.release --watch');
        expect(result.stdout).toContain(
          'watch: skipped (not an enrolled clone)',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case18b] an enrolled clone whose pr watch refuses', () => {
    when(
      '[t0] push and pr creation succeed; the clone is not in this repo registry',
      () => {
        then(
          'the push still succeeds, and the watch line names the refusal',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, push: 'allow' },
              branch: 'turtle/feature',
              commits: ['feat: test watch refusal'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });

            // .mock = fake gh cli - token check, empty pr list, pr create
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            // .mock = fake git push - returns success
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply'],
              env: {
                EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
                PATH: `${fakeBinDir}:${process.env.PATH}`,
                RHACHET_CLONE_SERIAL: 'a1a1a1a1-0000-4000-8000-00000000000a',
              },
            });

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('pr: pr #42 (created)');
            expect(result.stdout).toMatch(
              /watch: ✋ ConstraintError: .+; rerun: rhx git\.pull\.watch set --which 42 --mode apply/,
            );
            expect(
              result.stdout.split(fs.realpathSync(tempDir)).join('$REPO'),
            ).toMatchSnapshot();
            // the watch fault also lands on stderr, its failure channel
            expect(result.stderr).toMatch(
              /watch: ✋ ConstraintError: .+; rerun: rhx git\.pull\.watch set --which 42 --mode apply/,
            );
            expect(
              result.stderr
                .split('\n')
                .filter((line) => line.startsWith('watch: '))
                .join('\n')
                .split(fs.realpathSync(tempDir))
                .join('$REPO'),
            ).toMatchSnapshot();
          },
        );
      },
    );
  });

  given('[case18c] an enrolled clone whose pr watch replies', () => {
    // the push's own `watch:` line on stderr, apart from git and gh noise
    const asPushWatchStderrLine = (input: { stderr: string }): string =>
      input.stderr
        .split('\n')
        .filter((line) => line.startsWith('watch: '))
        .join('\n');

    /**
     * .what = a push from a copy of this skill, beside a stub git.pull.watch.set
     * .why  = the real set spawns a live daemon; the stub speaks set's json
     *         contract (`.line` on success, `.error` on refusal), so the push's
     *         relay of each reply is proven without a daemon left behind
     * .real = the real set's json reply is pinned in the git.pull.watch suites
     */
    const runPushBesideWatch = (input: {
      watchBody: string;
      pushArgs: string[];
      prFound?: string;
      stderrHint?: 'before' | 'after';
    }) => {
      // gh's hint block on stderr, on every `gh pr` call, before or after its value
      const hintOnPr =
        input.stderrHint === undefined
          ? ''
          : `emit_gh_hint() { printf '%s\\n' 'hint: if you need to wait for this pull request to update, use' 'hint:   gh event listen' >&2; }
if [[ "$1" == "pr" ]]; then ${input.stderrHint === 'before' ? 'emit_gh_hint' : 'trap emit_gh_hint EXIT'}; fi`;
      const tempDir = setupTempRepo({
        meterState: { uses: 3, push: 'allow' },
        branch: 'turtle/feature',
        commits: ['feat: test watch relay'],
        commitAuthor: {
          name: 'seaturtle[bot]',
          email: 'seaturtle@ehmpath.com',
        },
      });
      const skillsCopy = path.join(tempDir, '.skills');
      fs.mkdirSync(path.join(skillsCopy, 'git.commit'), { recursive: true });
      fs.mkdirSync(path.join(skillsCopy, 'git.pull.watch'), {
        recursive: true,
      });
      // the push sources a peer skill dir too (git/ holds the attribution ops)
      ['git.commit', 'git'].forEach((dir) => {
        const sourceDir = path.join(__dirname, '..', dir);
        fs.mkdirSync(path.join(skillsCopy, dir), { recursive: true });
        fs.readdirSync(sourceDir)
          .filter((name) => name.endsWith('.sh'))
          .forEach((name) =>
            fs.copyFileSync(
              path.join(sourceDir, name),
              path.join(skillsCopy, dir, name),
            ),
          );
      });
      // .mock = git.pull.watch.set, as its json contract
      fs.writeFileSync(
        path.join(skillsCopy, 'git.pull.watch', 'git.pull.watch.set.sh'),
        input.watchBody,
      );
      const fakeBinDir = path.join(tempDir, '.fakebin');
      fs.mkdirSync(fakeBinDir, { recursive: true });
      // .mock = fake gh cli - token check, pr list (empty, or the found pr), pr create
      fs.writeFileSync(
        path.join(fakeBinDir, 'gh'),
        `#!/bin/bash
${hintOnPr}
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
elif [[ "$1" == "pr" && "$2" == "list" ]]; then
  ${input.prFound ? `echo "${input.prFound}"` : ':'}
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  ${input.prFound ? 'echo "unexpected pr create; the pr was found" >&2; exit 4' : 'echo "https://github.com/test/repo/pull/42"'}
  exit 0
fi
exit 1
`,
      );
      fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');
      // .mock = fake git push - returns success
      fs.writeFileSync(
        path.join(fakeBinDir, 'git'),
        `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
      );
      fs.chmodSync(path.join(fakeBinDir, 'git'), '755');
      const result = runPush({
        tempDir,
        pushArgs: input.pushArgs,
        pushPath: path.join(skillsCopy, 'git.commit', 'git.commit.push.sh'),
        env: {
          EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
          PATH: `${fakeBinDir}:${process.env.PATH}`,
          RHACHET_CLONE_SERIAL: 'a1a1a1a1-0000-4000-8000-00000000000a',
        },
      });
      // the argv the stub set was handed, where the stub records it
      const argvLog = path.join(skillsCopy, 'git.pull.watch', 'argv.log');
      return {
        ...result,
        watchArgv: fs.existsSync(argvLog)
          ? fs.readFileSync(argvLog, 'utf-8').trim()
          : null,
      };
    };
    // .mock = set, as its json contract; it records the argv it was handed
    const WATCH_SET_LINE = `#!/bin/bash
printf '%s\\n' "$*" >"$(dirname "$0")/argv.log"
echo '{"line":"set → @:mechanic (daemon v1.40.0+abcd1234 pid 4242, spawned)"}'
`;

    when('[t0] the watch is set', () => {
      const result = useThen('the push runs', async () => ({
        tree: runPushBesideWatch({
          watchBody: WATCH_SET_LINE,
          pushArgs: ['--mode', 'apply'],
        }),
        json: runPushBesideWatch({
          watchBody: WATCH_SET_LINE,
          pushArgs: ['--mode', 'apply', '--output', 'json'],
        }),
      }));
      then('the tree relays the watch line', () => {
        expect(result.tree.exitCode).toBe(0);
        expect(result.tree.stdout).toContain(
          'watch: set → @:mechanic (daemon v1.40.0+abcd1234 pid 4242, spawned)',
        );
        expect(result.tree.stdout).toMatchSnapshot();
      });
      then('a watch that sets stays off stderr', () => {
        expect(result.tree.stderr).not.toContain('watch:');
        expect(result.json.stderr).not.toContain('watch:');
      });
      then('the json carries the watch line', () => {
        expect(result.json.exitCode).toBe(0);
        expect(JSON.parse(result.json.stdout).watch).toEqual(
          'set → @:mechanic (daemon v1.40.0+abcd1234 pid 4242, spawned)',
        );
      });
      then('set is handed the created pr', () => {
        expect(result.tree.watchArgv).toMatch(/--which 42 /);
        expect(result.tree.watchArgv).toContain('--mode apply');
      });
    });

    // vision case=4 and case=6: the watch handoff was the incident's push symptom
    (['before', 'after'] as const).forEach((stderrHint, index) => {
      when(
        `[t${index + 5}] gh prints a hint ${stderrHint} the value, on find and on create`,
        () => {
          const result = useThen('the push runs', async () => ({
            found: runPushBesideWatch({
              watchBody: WATCH_SET_LINE,
              pushArgs: ['--mode', 'apply'],
              prFound: '55',
              stderrHint,
            }),
            created: runPushBesideWatch({
              watchBody: WATCH_SET_LINE,
              pushArgs: ['--mode', 'apply'],
              stderrHint,
            }),
          }));
          then('set is handed exactly the found pr', () => {
            expect(result.found.exitCode).toBe(0);
            expect(result.found.stdout).toContain('pr #55 (found)');
            expect(result.found.watchArgv).toMatch(/--which 55 /);
          });
          then('set is handed exactly the created pr', () => {
            expect(result.created.exitCode).toBe(0);
            expect(result.created.stdout).toContain('pr #42 (created)');
            expect(result.created.watchArgv).toMatch(/--which 42 /);
          });
        },
      );
    });

    when('[t3] the pr was opened before; this push finds it (A6)', () => {
      const result = useThen('the push runs', async () => ({
        tree: runPushBesideWatch({
          watchBody: WATCH_SET_LINE,
          pushArgs: ['--mode', 'apply'],
          prFound: '55',
        }),
        json: runPushBesideWatch({
          watchBody: WATCH_SET_LINE,
          pushArgs: ['--mode', 'apply', '--output', 'json'],
          prFound: '55',
        }),
      }));
      then('set is handed the found pr, with no create', () => {
        expect(result.tree.exitCode).toBe(0);
        expect(result.tree.stdout).toContain('pr #55 (found)');
        expect(result.tree.watchArgv).toMatch(/--which 55 /);
        expect(result.tree.watchArgv).toContain('--mode apply');
      });
      then('the tree relays the watch line for the found pr', () => {
        expect(result.tree.stdout).toContain(
          'watch: set → @:mechanic (daemon v1.40.0+abcd1234 pid 4242, spawned)',
        );
        expect(result.tree.stdout).toMatchSnapshot();
      });
      then('the json carries the watch line for the found pr', () => {
        expect(result.json.exitCode).toBe(0);
        expect(JSON.parse(result.json.stdout).watch).toEqual(
          'set → @:mechanic (daemon v1.40.0+abcd1234 pid 4242, spawned)',
        );
        expect(JSON.parse(result.json.stdout)).toMatchSnapshot();
      });
    });

    when('[t1] the watch crashes before it can reply', () => {
      const result = useThen('the push runs', async () =>
        runPushBesideWatch({
          watchBody: `#!/bin/bash
echo "git.pull.watch.set.sh: line 9: syntax error near unexpected token" >&2
exit 2
`,
          pushArgs: ['--mode', 'apply'],
        }),
      );
      then(
        'the push succeeds and names the cause from stderr, with its class',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain(
            'watch: ✋ ConstraintError: the watch said naught (exit 2); stderr: git.pull.watch.set.sh: line 9: syntax error near unexpected token; rerun: rhx git.pull.watch set --which 42 --mode apply',
          );
          expect(result.stdout).toMatchSnapshot();
        },
      );
      then('the failed watch line rides stderr too', () => {
        expect(result.stderr).toContain(
          'watch: ✋ ConstraintError: the watch said naught (exit 2)',
        );
        expect(
          asPushWatchStderrLine({ stderr: result.stderr }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] the watch reports a malfunction', () => {
      const result = useThen('the push runs', async () =>
        runPushBesideWatch({
          watchBody: `#!/bin/bash
echo '{"error":{"class":"MalfunctionError","message":"the clone registry is unreadable; no watch was set","lines":[]}}'
exit 1
`,
          pushArgs: ['--mode', 'apply'],
        }),
      );
      then('the line carries the class from the reply', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'watch: 💥 MalfunctionError: the clone registry is unreadable; no watch was set; rerun: rhx git.pull.watch set --which 42 --mode apply',
        );
        expect(result.stdout).toMatchSnapshot();
      });
      then('the failed watch line rides stderr too', () => {
        expect(result.stderr).toContain(
          'watch: 💥 MalfunctionError: the clone registry is unreadable',
        );
        expect(
          asPushWatchStderrLine({ stderr: result.stderr }),
        ).toMatchSnapshot();
      });
    });

    when('[t4] the watch crashes, under --output json', () => {
      const result = useThen('the push runs', async () =>
        runPushBesideWatch({
          watchBody: `#!/bin/bash
echo "git.pull.watch.set.sh: line 9: syntax error near unexpected token" >&2
exit 2
`,
          pushArgs: ['--mode', 'apply', '--output', 'json'],
        }),
      );
      then(
        'the push succeeds; the json and stderr each name the failed watch',
        () => {
          expect(result.exitCode).toBe(0);
          expect(JSON.parse(result.stdout).watch).toContain(
            '✋ ConstraintError: the watch said naught (exit 2)',
          );
          expect(result.stderr).toContain(
            'watch: ✋ ConstraintError: the watch said naught (exit 2)',
          );
          expect(
            asPushWatchStderrLine({ stderr: result.stderr }),
          ).toMatchSnapshot();
        },
      );
    });
  });

  given('[case19] local main behind origin/main (PR #269 regression)', () => {
    when(
      '[t0] branch rebased onto origin/main but local main is behind',
      () => {
        then(
          'pr title/body only includes commits unique to feature branch',
          () => {
            // reproduce bug from PR #269:
            // 1. Feature branch created from main at commit A
            // 2. Other PRs merged to origin/main (commits B, C)
            // 3. User rebases feature branch onto origin/main
            // 4. Local main never updated (still at A)
            // 5. BUG: pr body included B, C (already on origin/main) because
            //    git.commit.push compared against local main, not origin/main

            // create bare "remote" repo
            const remoteDir = genTempDir({ slug: 'git-commit-push-remote' });
            spawnSync('git', ['init', '--bare'], { cwd: remoteDir });

            // create local repo
            const tempDir = genTempDir({
              slug: 'git-commit-push-local',
              git: true,
              symlink: [{ at: 'node_modules', to: 'node_modules' }],
            });

            // configure git user
            configureTestGitUser({ cwd: tempDir });

            // ensure default branch is main (CI may default to master)
            spawnSync('git', ['branch', '-m', 'master', 'main'], {
              cwd: tempDir,
            });

            // setup keyrack fixture
            const agentDir = path.join(tempDir, '.agent');
            fs.mkdirSync(agentDir, { recursive: true });
            fs.writeFileSync(
              path.join(agentDir, 'keyrack.yml'),
              `org: ehmpathy
env.all:
  - EHMPATHY_SEATURTLE_GITHUB_TOKEN
env.prod:
  # required for valid schema
`,
            );

            // setup .meter
            const meterDir = path.join(tempDir, '.meter');
            fs.mkdirSync(meterDir, { recursive: true });
            fs.writeFileSync(
              path.join(meterDir, 'git.commit.uses.jsonc'),
              JSON.stringify({ uses: 3, held: true }, null, 2),
            );
            fs.writeFileSync(
              path.join(tempDir, '.gitignore'),
              '.meter/\n.agent/\n',
            );
            spawnSync('git', ['add', '.gitignore'], { cwd: tempDir });
            spawnSync('git', ['commit', '-m', 'setup: gitignore'], {
              cwd: tempDir,
            });

            // add remote
            spawnSync('git', ['remote', 'add', 'origin', remoteDir], {
              cwd: tempDir,
            });

            // commit A on main (the point where local main will stay frozen)
            fs.writeFileSync(path.join(tempDir, 'a.txt'), 'commit A');
            spawnSync('git', ['add', 'a.txt'], { cwd: tempDir });
            spawnSync('git', ['commit', '-m', 'chore: commit A (shared)'], {
              cwd: tempDir,
            });

            // push main to origin
            spawnSync('git', ['push', '-u', 'origin', 'main'], {
              cwd: tempDir,
            });

            // create feature branch from main at point A
            spawnSync('git', ['checkout', '-b', 'turtle/feature'], {
              cwd: tempDir,
            });

            // add feature commit D on feature branch
            fs.writeFileSync(path.join(tempDir, 'd.txt'), 'commit D');
            spawnSync('git', ['add', 'd.txt'], { cwd: tempDir });
            spawnSync(
              'git',
              ['commit', '-m', 'feat(feature): commit D (unique to branch)'],
              { cwd: tempDir },
            );

            // switch back to main and add commits B, C (like other PRs were merged)
            spawnSync('git', ['checkout', 'main'], { cwd: tempDir });

            fs.writeFileSync(path.join(tempDir, 'b.txt'), 'commit B');
            spawnSync('git', ['add', 'b.txt'], { cwd: tempDir });
            spawnSync(
              'git',
              ['commit', '-m', 'fix(api): commit B (on origin, not local)'],
              { cwd: tempDir },
            );

            fs.writeFileSync(path.join(tempDir, 'c.txt'), 'commit C');
            spawnSync('git', ['add', 'c.txt'], { cwd: tempDir });
            spawnSync(
              'git',
              [
                'commit',
                '-m',
                'chore(release): commit C (on origin, not local)',
              ],
              { cwd: tempDir },
            );

            // push B and C to origin
            spawnSync('git', ['push', 'origin', 'main'], { cwd: tempDir });

            // reset local main back to A (user never pulled)
            spawnSync('git', ['reset', '--hard', 'HEAD~2'], { cwd: tempDir });

            // verify local main is behind origin/main
            const behindCheck = spawnSync(
              'git',
              ['rev-list', '--count', 'main..origin/main'],
              { cwd: tempDir, encoding: 'utf-8' }, // note: library api requires this term
            );
            expect(behindCheck.stdout.trim()).toBe('2');

            // switch to feature branch
            spawnSync('git', ['checkout', 'turtle/feature'], { cwd: tempDir });

            // rebase feature branch onto origin/main (this is where the bug triggers)
            // after rebase: feature has A, B, C, D
            // local main still has: A
            // origin/main has: A, B, C
            spawnSync('git', ['rebase', 'origin/main'], { cwd: tempDir });

            // verify feature branch now has B and C in history
            const featureLog = spawnSync('git', ['log', '--oneline', '-5'], {
              cwd: tempDir,
              encoding: 'utf-8', // note: library api requires this term
            });
            expect(featureLog.stdout).toContain('commit B');
            expect(featureLog.stdout).toContain('commit C');
            expect(featureLog.stdout).toContain('commit D');

            // .mock = fake gh cli to bypass token validation
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
# mock gh api /user to return ehm-seaturtle
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            // run git.commit.push in plan mode
            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'plan', '--output', 'json'],
              env: {
                EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            expect(result.exitCode).toBe(0);
            const parsed = JSON.parse(result.stdout.trim());

            // CRITICAL: pr_title should be commit D, NOT commit B
            // if this fails, the bug from PR #269 is reproduced
            // BUG behavior: pr_title = "fix(api): commit B (on origin, not local)"
            // CORRECT behavior: pr_title = "feat(feature): commit D (unique to branch)"
            expect(parsed.pr_title).toBe(
              'feat(feature): commit D (unique to branch)',
            );
            expect(parsed.pr_title).not.toContain('commit B');
            expect(parsed.pr_title).not.toContain('commit C');
          },
        );
      },
    );

    when('[t1] also verify PR body excludes origin/main commits', () => {
      then('pr body only has feature branch commit body', () => {
        // same setup with rebase, check tree output
        const remoteDir = genTempDir({ slug: 'git-commit-push-remote-body' });
        spawnSync('git', ['init', '--bare'], { cwd: remoteDir });

        const tempDir = genTempDir({
          slug: 'git-commit-push-local-body',
          git: true,
          symlink: [{ at: 'node_modules', to: 'node_modules' }],
        });

        configureTestGitUser({ cwd: tempDir });

        const agentDir = path.join(tempDir, '.agent');
        fs.mkdirSync(agentDir, { recursive: true });
        fs.writeFileSync(
          path.join(agentDir, 'keyrack.yml'),
          `org: ehmpathy
env.all:
  - EHMPATHY_SEATURTLE_GITHUB_TOKEN
env.prod:
`,
        );

        const meterDir = path.join(tempDir, '.meter');
        fs.mkdirSync(meterDir, { recursive: true });
        fs.writeFileSync(
          path.join(meterDir, 'git.commit.uses.jsonc'),
          JSON.stringify({ uses: 3, held: true }, null, 2),
        );
        fs.writeFileSync(
          path.join(tempDir, '.gitignore'),
          '.meter/\n.agent/\n',
        );
        spawnSync('git', ['add', '.gitignore'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'setup'], { cwd: tempDir });

        spawnSync('git', ['remote', 'add', 'origin', remoteDir], {
          cwd: tempDir,
        });

        // commit A on main
        fs.writeFileSync(path.join(tempDir, 'a.txt'), 'a');
        spawnSync('git', ['add', 'a.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'chore: A'], { cwd: tempDir });
        spawnSync('git', ['push', '-u', 'origin', 'main'], { cwd: tempDir });

        // create feature branch and add commit D
        spawnSync('git', ['checkout', '-b', 'turtle/feature'], {
          cwd: tempDir,
        });
        fs.writeFileSync(path.join(tempDir, 'd.txt'), 'd');
        spawnSync('git', ['add', 'd.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'feat: D unique to feature'], {
          cwd: tempDir,
        });

        // switch to main, add B and C, push to origin
        spawnSync('git', ['checkout', 'main'], { cwd: tempDir });
        fs.writeFileSync(path.join(tempDir, 'b.txt'), 'b');
        spawnSync('git', ['add', 'b.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'fix: B on origin'], {
          cwd: tempDir,
        });
        fs.writeFileSync(path.join(tempDir, 'c.txt'), 'c');
        spawnSync('git', ['add', 'c.txt'], { cwd: tempDir });
        spawnSync('git', ['commit', '-m', 'chore: C on origin'], {
          cwd: tempDir,
        });
        spawnSync('git', ['push', 'origin', 'main'], { cwd: tempDir });

        // reset local main back to A
        spawnSync('git', ['reset', '--hard', 'HEAD~2'], { cwd: tempDir });

        // rebase feature branch onto origin/main
        spawnSync('git', ['checkout', 'turtle/feature'], { cwd: tempDir });
        spawnSync('git', ['rebase', 'origin/main'], { cwd: tempDir });

        // .mock = fake gh cli to bypass token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
# mock gh api /user to return ehm-seaturtle
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        // tree output should show D as title, not B or C
        expect(result.stdout).toContain('title: feat: D unique to feature');
        expect(result.stdout).not.toContain('B on origin');
        expect(result.stdout).not.toContain('C on origin');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given(
    '[case20] both keyrack sources locked → guide to as-human (sad path)',
    () => {
      when('[t0] no user keyrack, no ehmpath host manifest', () => {
        then(
          'the commit is pushed, then a guide names the as-human fallback',
          () => {
            // relock ehmpath to clear daemon cache
            const relockResult = spawnSync(
              'npx',
              ['rhachet', 'keyrack', 'relock', '--owner', 'ehmpath'],
              {
                encoding: 'utf-8',
                stdio: 'pipe',
              },
            );
            if (relockResult.status !== 0) {
              throw new MalfunctionError('keyrack relock failed', {
                status: relockResult.status,
                stderr: relockResult.stderr,
              });
            }

            // create fake HOME with no keyrack host manifests
            const fakeHome = genTempDir({
              slug: 'fake-home-all-locked',
            });

            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: all locked test'],
              withKeyrack: true,
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            // .mock = fake git push success so we reach the keyrack step (push is un-gated)
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
              env: {
                HOME: fakeHome,
                PATH: `${fakeBinDir}:${process.env.PATH}`,
                // clear token so keyrack actually tries to fetch
                EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
              },
            });

            // caller must choose: unlock keyrack, or retry as-human
            expect(result.exitCode).toBe(2);
            // the guide surfaces the keyrack failure and the as-human fallback
            expect(result.stderr).toContain('found no ehmpath token');
            expect(result.stderr).toContain(
              'rhx git.commit.push --mode apply --auth as-human',
            );
            expect(result.stdout).toMatchSnapshot();

            // 🔴 .why the cause tail is MASKED = this line once read "fake HOME
            //        → keyrack fetch captures no stderr → causeless", and the
            //        premise was simply false. a real rhachet under a fake HOME
            //        DOES emit `cause: ConstraintError: host manifest not
            //        found`, and that text quotes the fake home's ABSOLUTE path
            //        — a fresh temp dir per run, so an unmasked snapshot here
            //        could never hold.
            //
            //        ⇒ it passed for as long as it did because the assertion
            //        was graded against whatever the host happened to be
            //        provisioned with, never against a fact the test controls.
            //        that is an ambient read, and the mask plus the pinned HOME
            //        are what retire it (rule.require.hermetic-tests).
            expect(maskKeyrackCause(result.stderr)).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case21] global blocker guard', () => {
    when('[t0] global blocker is active but local meter allows push', () => {
      then('exits with global blocked error', () => {
        // create fake HOME with global blocker
        const fakeHome = genTempDir({
          slug: 'fake-home-global-blocked',
        });
        const globalMeterDir = path.join(
          fakeHome,
          '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter',
        );
        fs.mkdirSync(globalMeterDir, { recursive: true });
        fs.writeFileSync(
          path.join(globalMeterDir, 'git.commit.uses.jsonc'),
          JSON.stringify({ blocked: true }, null, 2),
        );

        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: global blocked test'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            HOME: fakeHome,
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
          },
        });

        expect(result.exitCode).toBe(2); // blocked by constraints
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain('commits blocked globally');
        expect(result.stdout).toContain('git.commit.uses allow --global');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] global blocker is not active', () => {
      then('proceeds to local meter check', () => {
        // create fake HOME with NO global blocker
        const fakeHome = genTempDir({
          slug: 'fake-home-no-global-block',
        });

        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: no global block test'],
        });

        // .mock = fake gh cli for token validation
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ "$1" == "api" && "$2" == "/user" ]]; then
  echo '{"login":"ehm-seaturtle"}'
  exit 0
fi
exit 1`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            HOME: fakeHome,
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        // should NOT be blocked by global blocker
        expect(result.stdout).not.toContain('commits blocked globally');
        // should proceed to plan output
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('heres the wave');
      });
    });

    when('[t2] global blocker file is corrupt', () => {
      then('fails safe with file corrupt error', () => {
        // create fake HOME with corrupt global blocker file
        const fakeHome = genTempDir({
          slug: 'fake-home-corrupt-global',
        });
        const globalMeterDir = path.join(
          fakeHome,
          '.rhachet/storage/repo=ehmpathy/role=mechanic/.meter',
        );
        fs.mkdirSync(globalMeterDir, { recursive: true });
        fs.writeFileSync(
          path.join(globalMeterDir, 'git.commit.uses.jsonc'),
          'not valid json {{{',
        );

        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: corrupt global test'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          env: {
            HOME: fakeHome,
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
          },
        });

        // a damaged file is a malfunction (exit 1), as on `git.commit.set`
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain(
          '💥 MalfunctionError: global blocker file corrupt',
        );
      });
    });
  });

  given('[case29b] the ORG meter file is corrupt, and push meets it', () => {
    /**
     * 🔴 .what = the clamp for the repair this diff shipped into
     *        `git.commit.push.sh`'s org-blocker arm.
     *
     * 🔴 .why = before the repair, a corrupt org meter fell into the `else`
     *        branch and printed `ask your human to allow: $ git.commit.uses
     *        allow --org <org>` — which is a TRAP, and one the codebase had
     *        already named: `allow --org` writes a key INTO the file, and the
     *        file cannot be parsed to write into. `git.commit.set.sh:754-758`
     *        guards the identical state and says so in a comment; the push arm
     *        simply never learned it.
     *
     * ⇒ .why it was shipped with no test = it was not. this case IS that test,
     *        added after a reviewer caught the absent coverage
     *        (rule.require.test-covered-repairs). `[case51]` (set) and
     *        `[case37]` (uses) prove the other two consumers of this one
     *        state; this is the third, and it was the only one unproven.
     *
     * .note = it pins exit 1 and `💥 MalfunctionError`, the same as `set` on
     *        this state: a damaged file is a malfunction on every surface.
     */
    when('[t0] plan mode, with an org meter that will not parse', () => {
      const result = useThen('the push refuses', () => {
        const fakeHome = genTempDir({ slug: 'fake-home-corrupt-org' });
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: corrupt org test'],
        });
        return runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
          tempHome: fakeHome,
          orgStateRaw: '{ this is not json',
          env: {
            HOME: fakeHome,
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
          },
        });
      });

      then('it refuses as a malfunction, and names the corrupt file', () => {
        // .why exit 1 = a damaged file is a malfunction, as `git.commit.set`
        //        already exits on this same state; the header names the class
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain('bummer dude');
        expect(result.stdout).toContain(
          '💥 MalfunctionError: org meter file corrupt',
        );
      });

      then('🔴 it names the PATH — the shared body, not the headline', () => {
        // .why = the headline is now the shared `ORG_CORRUPT_HEADLINE` and
        //        carries no path, so the body is the ONLY thing that can name
        //        the file on this surface. before the repair the push arm
        //        printed no body at all — restore that and this goes red.
        expect(result.stdout).toContain(
          '~/.rhachet/storage/repo=ehmpathy/role=mechanic/.meter/git.commit.uses.org.jsonc',
        );
        expect(result.stdout).toContain('cat ');
        expect(result.stdout).toContain('rm -r ');
      });

      then('🔴 the TRAP instruction is never offered', () => {
        // the teeth. `allow --org` writes a key INTO a file that cannot be
        // parsed to write into — a remedy that cannot work. restore the old
        // `else` arm and this line goes red.
        expect(result.stdout).not.toContain('allow --org');
        expect(result.stdout).not.toContain('ask your human to allow');
      });

      then('the whole refusal renders as one pinned shape', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case30] --auth plan mode reflects the pr-open source', () => {
    when('[t0] --auth as-human', () => {
      then('plan shows the pr opens via the gh cli login', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: auth human plan'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan', '--auth', 'as-human'],
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'opened: as-human (gh cli login, fallback)',
        );
        expect(result.stdout).toMatchSnapshot();
        // pin stderr too (expected empty) so a stray warn cannot slip in unseen
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] no --auth (default)', () => {
      then('plan names the walk: keyrack, then ambient', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: auth default plan'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan'],
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'opened: as-ehmpath (via keyrack, then ambient), then as-human',
        );
        expect(result.stdout).toMatchSnapshot();
        // pin stderr too (expected empty) so a stray warn cannot slip in unseen
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t2] --auth json plan', () => {
      then('json carries the auth mode', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: auth json plan'],
        });

        const result = runPush({
          tempDir,
          pushArgs: [
            '--mode',
            'plan',
            '--output',
            'json',
            '--auth',
            'as-human',
          ],
        });

        expect(result.exitCode).toBe(0);
        expect(JSON.parse(result.stdout).auth).toEqual('as-human');
        expect(result.stdout).toMatchSnapshot();
        // pin stderr too (expected empty) so a stray warn cannot slip in unseen
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case22] invalid --auth value', () => {
    when('[t0] --auth as-robot (unsupported)', () => {
      then('exits as constraint with a clear error', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: auth invalid'],
        });

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'plan', '--auth', 'as-robot'],
        });

        expect(result.exitCode).toBe(2);
        expect(result.stderr + result.stdout).toContain(
          "--auth must be 'as-ehmpath' or 'as-ehmpath-via-keyrack' or 'as-ehmpath-via-ambient' or 'as-human'",
        );
        // the error rides both streams per skill-output-streams; snap both
        expect(result.stdout).toMatchSnapshot();
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case23] --auth as-human apply opens the pr via ambient gh', () => {
    when('[t0] no keyrack token, gh cli login available', () => {
      then('push succeeds and the pr opens without a GH_TOKEN override', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: auth human apply'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });

        // .mock = fake gh — fail loud if a GH_TOKEN override leaks in (as-human must
        // use the ambient login, never the keyrack token)
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
if [[ -n "$GH_TOKEN" ]]; then
  echo "unexpected GH_TOKEN override under as-human" >&2
  exit 3
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/77"
  exit 0
fi
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

        // .mock = fake git push success; pass through other git commands
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
          env: {
            PATH: `${fakeBinDir}:${process.env.PATH}`,
          },
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('cowabunga');
        expect(result.stdout).toContain(
          'opened: as-human (gh cli login, fallback)',
        );
        expect(result.stdout).toMatchSnapshot();
        // pin stderr too (expected empty on the success path) so a stray warn
        // or debug line cannot slip in unseen
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given(
    '[case24] --auth as-ehmpath guides to as-human on keyrack failure',
    () => {
      when(
        '[t0] push succeeds but the ehmpath keyrack token is unavailable',
        () => {
          then(
            'the commit is pushed, then a guide names the as-human fallback',
            () => {
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: auth ehmpath guide'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              // .mock = fake git push success so we reach the token step (un-gated push)
              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              // no EHMPATHY_SEATURTLE_GITHUB_TOKEN → keyrack fetch fails → guide
              //
              // 🔴 .why HOME is PINNED to a temp dir = without it this case read
              //        how the real host is provisioned, so whether a `cause:`
              //        rode stderr depended on whether `keyrack init` had run
              //        for owner ehmpath on this machine. the assert below then
              //        graded the HOST, never the skill.
              //
              //        ⇒ measured: it passed beside `[case20]` for months and
              //        the two went red TOGETHER, in opposite directions —
              //        case20 got a cause it declared impossible, this one lost
              //        a cause it declared certain. one ambient input, two
              //        contradictory expectations of it.
              //
              // .why a fake HOME rather than a fake rhachet = the real rhachet
              //        is this case's whole point (case38 owns the faked path).
              //        an absent manifest makes the REAL tool fail the same way
              //        every time, which is hermetic without a stub.
              const fakeHome = path.join(tempDir, '.fakehome');
              fs.mkdirSync(fakeHome, { recursive: true });

              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
                env: {
                  HOME: fakeHome,
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                },
              });

              expect(result.exitCode).toBe(2); // caller must choose
              expect(result.stderr).toContain('found no ehmpath token');
              expect(result.stderr).toContain(
                'rhx git.commit.push --mode apply --auth as-human',
              );
              // the real keyrack cause rides stderr. with HOME pinned above, an
              // absent manifest is now a FACT of the fixture rather than of the
              // machine, so this assert grades the skill
              expect(result.stderr).toContain('cause:');
              // tree mode delivers the guide on stdout per skill-output-streams
              expect(result.stdout).toMatchSnapshot();
              // lock the stderr guide framing too (r008/r010: snapshot
              // exhaustiveness on the user-facing stream); the cause tail still
              // quotes abs paths and a rhachet version, so it stays masked
              expect(maskKeyrackCause(result.stderr)).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case25] --auth as-ehmpath keyrack failure in json mode emits a json error on stdout',
    () => {
      when('[t0] json output, push succeeds, keyrack token unavailable', () => {
        then(
          'stdout carries a machine-readable error, stderr carries the guide',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: auth ehmpath json guide'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            // .mock = fake git push success so we reach the token step (un-gated push)
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            // no EHMPATHY_SEATURTLE_GITHUB_TOKEN → keyrack fetch fails → guide
            const result = runPush({
              tempDir,
              pushArgs: [
                '--mode',
                'apply',
                '--output',
                'json',
                '--auth',
                'as-ehmpath',
              ],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            expect(result.exitCode).toBe(2); // caller must choose
            // stdout is a valid, machine-readable error object (not prose)
            const parsed = JSON.parse(result.stdout.trim());
            expect(parsed.status).toBe('error');
            expect(parsed.error).toContain('--auth as-human');
            // the json error stays concise: the raw keyrack trace never taints
            // the machine object — it rides stderr as the cause instead
            expect(parsed.error).not.toContain('cause:');
            // stderr carries the human-readable guide AND the real cause
            expect(result.stderr).toContain('found no ehmpath token');
            expect(result.stderr).toContain(
              'rhx git.commit.push --mode apply --auth as-human',
            );
            expect(result.stderr).toContain('cause:');
            // stdout json is deterministic (concise), so it stays snapshot-locked
            expect(result.stdout).toMatchSnapshot();
            // lock the stderr guide framing too (r008/r010: snapshot
            // exhaustiveness) — the cause tail is masked, the guide above it
            // is snapshot-locked
            expect(maskKeyrackCause(result.stderr)).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case38b] --auth as-ehmpath names the fix that fits the keyrack status',
    () => {
      /**
       * .what = drive the token fetch against a fake keyrack that replies with
       *         one json status, the way the real keyrack does (json on stdout,
       *         exit 2 when not granted)
       * .why  = an absent key cannot be unlocked, so the guide must name a human
       *         fill for it; a locked key still needs the unlock alone
       */
      const runWithKeyrackStatus = (input: { status: string }) => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, push: 'allow' },
          branch: 'turtle/feature',
          commits: ['feat: keyrack status names the fix'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
          fakeRhachet: `#!/bin/bash
# fake keyrack: every get replies with one json status; unlock does naught
if [[ "$2" == "get" ]]; then
  echo '{"status":"${input.status}","slug":"ehmpathy.prep.EHMPATHY_SEATURTLE_GITHUB_TOKEN"}'
  exit 2
fi
exit 1
`,
        });

        // .mock = fake git push success so we reach the token step
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');
        const env = {
          PATH: `${fakeBinDir}:${process.env.PATH}`,
          EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
        };

        return {
          tree: runPush({
            tempDir,
            pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
            env,
          }),
          json: runPush({
            tempDir,
            pushArgs: [
              '--mode',
              'apply',
              '--auth',
              'as-ehmpath',
              '--output',
              'json',
            ],
            env,
          }),
        };
      };

      when('[t0] keyrack replies status absent', () => {
        const result = useThen('the push runs', async () =>
          runWithKeyrackStatus({ status: 'absent' }),
        );
        then('it exits 2 with the pr-open guide', () => {
          expect(result.tree.exitCode).toBe(2);
          expect(result.tree.stdout).toContain('found no ehmpath token');
        });
        then('the guide names a human fill, then the unlock', () => {
          expect(result.tree.stdout).toContain(
            'a human fills the absent ehmpath keyrack token, then unlocks it',
          );
          expect(result.tree.stdout).toContain(
            '$ rhx keyrack fill --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN',
          );
          expect(result.tree.stdout).toContain(
            '$ rhx keyrack unlock --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN',
          );
          // the fill comes first: an unlock of an absent key is a dead end
          expect(result.tree.stdout.indexOf('keyrack fill')).toBeLessThan(
            result.tree.stdout.indexOf('keyrack unlock'),
          );
          expect(result.tree.stdout).toMatchSnapshot();
        });
        then('the json error names the fill', () => {
          expect(result.json.exitCode).toBe(2);
          const parsed = JSON.parse(result.json.stdout);
          expect(parsed.status).toEqual('error');
          expect(parsed.error).toContain('a human fills the keyrack token');
        });
      });

      when('[t1] keyrack replies status locked', () => {
        const result = useThen('the push runs', async () =>
          runWithKeyrackStatus({ status: 'locked' }),
        );
        then('the guide names the unlock alone, no fill', () => {
          expect(result.tree.exitCode).toBe(2);
          expect(result.tree.stdout).toContain(
            'unlock the ehmpath keyrack, so the seaturtle can open the pr',
          );
          expect(result.tree.stdout).not.toContain('keyrack fill');
          expect(result.tree.stdout).toMatchSnapshot();
        });
        then('the json error names the unlock', () => {
          const parsed = JSON.parse(result.json.stdout);
          expect(parsed.error).toContain('(or unlock keyrack)');
        });
      });
    },
  );

  given(
    '[case38] --auth as-ehmpath surfaces the exact keyrack cause in the guide',
    () => {
      when(
        '[t0] the keyrack fetch fails with a known, deterministic error',
        () => {
          then(
            'the guide names the fallback AND the stderr carries the cause verbatim',
            () => {
              // a fake rhachet stands in for the keyrack communicator so the cause
              // text is deterministic (a real rhachet failure emits machine-
              // dependent paths + a pid). it fails every keyrack call with one
              // fixed line, so the surfaced cause is snapshot-stable. this is the
              // one case that locks the exact cause rendering; the real-rhachet
              // sad paths (case15/16/20/24/25) assert only that a cause rides
              // stderr, since their cause text is machine dependent.
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: auth ehmpath cause surfaced'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
                fakeRhachet: `#!/bin/bash
# deterministic fake keyrack: fails every call with one fixed cause line.
# $2 is the keyrack subcommand (get / unlock / get across the fetch's tries).
echo "fake keyrack: $2 unreachable (host manifest absent)" >&2
exit 1
`,
              });

              // .mock = fake git push success so we reach the token step (un-gated push)
              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              // no EHMPATHY_SEATURTLE_GITHUB_TOKEN → keyrack fetch fails → guide
              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
                },
              });

              expect(result.exitCode).toBe(2); // caller must choose
              // the guide names the fallback, and the deterministic cause rides
              // stderr so the human learns WHY the fetch failed
              expect(result.stderr).toContain('found no ehmpath token');
              expect(result.stderr).toContain(
                'fake keyrack: get unreachable (host manifest absent)',
              );
              // the pretty stdout guide stays clean of the raw cause
              expect(result.stdout).not.toContain('fake keyrack:');
              // snapshot both streams: stdout = causeless guide, stderr = guide +
              // the exact cause line(s) — the deterministic proof of surfacing
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case26] --auth as-human guides to the two fixes when gh is not logged in',
    () => {
      when('[t0] push succeeds but the ambient gh login is unavailable', () => {
        then(
          'the commit is pushed, then a guide names unlock-keyrack + gh-auth-login',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: auth human no-login guide'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });

            // .mock = fake gh — the ambient login is absent, so every pr op fails with
            // the auth signature gh emits when it has no usable credential
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ "$1" == "pr" ]]; then
  echo "gh: To use GitHub CLI, please run: gh auth login" >&2
  echo "HTTP 401: Bad credentials" >&2
  exit 1
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            // .mock = fake git push success so we reach the pr-open step (un-gated push)
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            // caller must fix: unlock keyrack, or gh auth login
            expect(result.exitCode).toBe(2);
            // the guide names BOTH fixes so it is correct whichever mode failed
            expect(result.stderr).toContain('no usable gh credential');
            expect(result.stderr).toContain(
              'rhx keyrack unlock --owner ehmpath --env prep',
            );
            expect(result.stderr).toContain('gh auth login');
            // tree mode delivers the guide on both streams per skill-output-streams
            expect(result.stdout).toContain('gh auth login');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case39] --auth as-human + --output json emits a json error when gh is not logged in',
    () => {
      when(
        '[t0] json output, push succeeds, ambient gh login unavailable',
        () => {
          then(
            'stdout carries a machine-readable error, stderr carries the two-fix guide',
            () => {
              // the as-ehmpath fallback has both a tree (case24) and json (case25)
              // guide locked; this locks the SAME json contract on the as-human
              // side so the two auth modes stay symmetric (contract-snapshot-
              // exhaustiveness). the fake gh emits a fixed auth signature, so both
              // streams are deterministic and snapshot-safe.
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: auth human json guide'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake gh — the ambient login is absent, so every pr op fails with
              // the auth signature gh emits when it has no usable credential
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "pr" ]]; then
  echo "gh: To use GitHub CLI, please run: gh auth login" >&2
  echo "HTTP 401: Bad credentials" >&2
  exit 1
fi
exit 1
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              // .mock = fake git push success so we reach the pr-open step (un-gated push)
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              const result = runPush({
                tempDir,
                pushArgs: [
                  '--mode',
                  'apply',
                  '--output',
                  'json',
                  '--auth',
                  'as-human',
                ],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                },
              });

              // caller must fix: unlock keyrack, or gh auth login
              expect(result.exitCode).toBe(2);
              // stdout is a valid, machine-readable error object (not prose)
              const parsed = JSON.parse(result.stdout.trim());
              expect(parsed.status).toBe('error');
              expect(parsed.error).toContain('gh auth login');
              // stderr carries the human-readable two-fix guide
              expect(result.stderr).toContain('no usable gh credential');
              expect(result.stderr).toContain('gh auth login');
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case27] a non-auth gh failure does NOT fire the two-fix guide',
    () => {
      when(
        '[t0] pr create fails for a branch-protection reason (not auth)',
        () => {
          then(
            'the generic failure is surfaced, the auth guide stays silent',
            () => {
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: auth human non-auth failure'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake gh — the login is fine (pr list works), but pr create fails
              // for a clearly non-auth reason: branch protection. the guide must
              // NOT fire — this proves is_gh_auth_failure never misdirects.
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "GraphQL: Changes must be made through a pull request; required status checks are expected (createPullRequest)" >&2
  exit 1
fi
exit 1
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              // .mock = fake git push success so we reach the pr-open step (un-gated push)
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                },
              });

              // push succeeded, but the non-auth pr create failed. the pr-open
              // outcome is decomposed from the push transport, so a failed
              // pr-open surfaces as a caller-must-fix constraint (exit 2) rather
              // than ride the push success as exit 0 (which would let a chained
              // caller believe a pr exists when none opened)
              expect(result.exitCode).toBe(2);
              // the generic failure path is taken, verbatim from gh
              expect(result.stdout).toContain('pr creation failed');
              // gh's whole reason reaches the human, never cut mid-cause
              expect(result.stdout).toContain(
                'required status checks are expected (createPullRequest)',
              );
              // the header no longer celebrates — the pr did not open
              expect(result.stdout).toContain("pushed but the pr didn't open");
              // stream parity: the failure tree also rides stderr, so a
              // stderr-only consumer sees why exit 2 happened, not just the code
              // (rule.require.skill-output-streams)
              expect(result.stderr).toContain("pushed but the pr didn't open");
              // the two-fix auth guide must stay silent on both streams
              expect(result.stdout).not.toContain('no usable gh credential');
              expect(result.stderr).not.toContain('no usable gh credential');
              expect(result.stdout).toMatchSnapshot();
              // the mock echoes the branch-protection error to stderr; lock that
              // exact text so its format cannot drift undetected
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case28] --auth as-human, the pr already exists → found branch (not created)',
    () => {
      when('[t0] gh pr list returns an extant pr number', () => {
        then(
          'the tree states pr #N (found) and opened: as-human, no create attempt',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: auth human found'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });

            // .mock = fake gh — a pr already exists on this branch, so pr list returns
            // its number and the create branch must never run. fail loud if a
            // GH_TOKEN override leaks (as-human must ride the ambient login) or
            // if pr create is ever reached.
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
echo "$*" >> "${fakeBinDir}/gh.calls.log"
if [[ -n "$GH_TOKEN" ]]; then
  echo "unexpected GH_TOKEN override under as-human" >&2
  exit 3
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo "55"
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "unexpected pr create — an extant pr should short-circuit to found" >&2
  exit 4
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            // .mock = fake git push success; pass through other git commands
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            // the found branch ran: exit 0, pr #55 (found), opened as-human
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('pr: pr #55 (found)');
            expect(result.stdout).toContain(
              'opened: as-human (gh cli login, fallback)',
            );
            expect(result.stdout).toMatchSnapshot();
            // pin stderr too (expected empty on the found path) to catch drift
            expect(result.stderr).toMatchSnapshot();
            // a found pull's body is never touched: gh saw only the lookup
            const ghCalls = fs
              .readFileSync(path.join(fakeBinDir, 'gh.calls.log'), 'utf-8')
              .trim()
              .split('\n');
            expect(ghCalls.length).toBeGreaterThan(0);
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
          },
        );
      });
    },
  );

  /**
   * .what = run push against a fake gh whose pr list/create print the given
   *         value, with gh's hint block on stderr before or after it
   * .why = recent gh builds print a hint on stderr even on exit 0; the push
   *        must read the value from stdout alone, in either order
   */
  const runPushBesideGhHint = (input: {
    stderrHint: 'before' | 'after';
    prListValue: string;
    prCreateValue: string | null;
    prListFault?: string;
    prCreateFault?: string;
    outputJson?: boolean;
  }) => {
    const tempDir = setupTempRepo({
      meterState: { uses: 3, held: true },
      branch: 'turtle/feature',
      commits: ['feat: reef hint'],
      commitAuthor: {
        name: 'seaturtle[bot]',
        email: 'seaturtle@ehmpath.com',
      },
    });

    const fakeBinDir = path.join(tempDir, '.fakebin');
    fs.mkdirSync(fakeBinDir, { recursive: true });

    // .mock = fake gh: pr list / pr create print their value, beside gh's
    // stderr hint; a create with no value declared fails loud
    const hintEcho = `printf '%s\\n' 'hint: if you need to wait for this pull request to update, use' 'hint:   gh event listen' >&2`;
    const createBodyOfValue =
      input.prCreateValue === null
        ? `echo "unexpected pr create" >&2; exit 4`
        : `echo "${input.prCreateValue}"; exit 0`;
    const createBody =
      input.prCreateFault === undefined
        ? createBodyOfValue
        : `echo "${input.prCreateFault}" >&2; exit 1`;
    const listBody =
      input.prListFault === undefined
        ? `echo "${input.prListValue}"; exit 0`
        : `echo "${input.prListFault}" >&2; exit 1`;
    fs.writeFileSync(
      path.join(fakeBinDir, 'gh'),
      `#!/bin/bash
echo "$*" >> "${fakeBinDir}/gh.calls.log"
emit_gh_hint() { ${hintEcho}; }
if [[ "$1" == "pr" ]]; then
  ${input.stderrHint === 'before' ? 'emit_gh_hint' : 'trap emit_gh_hint EXIT'}
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  ${listBody}
fi
if [[ "$1" == "pr" && "$2" == "create" ]]; then
  ${createBody}
fi
exit 1
`,
    );
    fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

    // .mock = fake git push success; pass through other git commands
    fs.writeFileSync(
      path.join(fakeBinDir, 'git'),
      `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
    );
    fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

    const result = runPush({
      tempDir,
      pushArgs: [
        '--mode',
        'apply',
        '--auth',
        'as-human',
        ...(input.outputJson ? ['--output', 'json'] : []),
      ],
      env: { PATH: `${fakeBinDir}:${process.env.PATH}` },
    });
    const ghCalls = fs
      .readFileSync(path.join(fakeBinDir, 'gh.calls.log'), 'utf-8')
      .trim()
      .split('\n');
    return { result, ghCalls };
  };

  given(
    '[case42] the pr already exists, gh prints a hint beside the number',
    () => {
      (['before', 'after'] as const).forEach((stderrHint, index) => {
        when(`[t${index}] the hint lands ${stderrHint} the pr number`, () => {
          then('the tree says one clean pr #55 (found), no create', () => {
            const { result, ghCalls } = runPushBesideGhHint({
              stderrHint,
              prListValue: '55',
              prCreateValue: null,
            });

            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('pr: pr #55 (found)');
            expect(result.stdout).not.toContain('hint:');
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          });
        });
        when(
          `[t${index + 2}] the hint lands ${stderrHint} the pr number, under --output json`,
          () => {
            then('the json names pr #55 (found), with no hint in it', () => {
              const { result } = runPushBesideGhHint({
                stderrHint,
                prListValue: '55',
                prCreateValue: null,
                outputJson: true,
              });

              expect(result.exitCode).toBe(0);
              const json = JSON.parse(result.stdout);
              expect(json.pr).toEqual('ok');
              expect(json.pr_status).toEqual('pr #55 (found)');
              expect(result.stdout).not.toContain('hint:');
              expect(result.stdout).toMatchSnapshot();
            });
          },
        );
      });
    },
  );

  given('[case43] no pr yet, gh prints a hint beside the created url', () => {
    (['before', 'after'] as const).forEach((stderrHint, index) => {
      when(`[t${index}] the hint lands ${stderrHint} the url`, () => {
        then('the tree says one clean pr #77 (created)', () => {
          const { result } = runPushBesideGhHint({
            stderrHint,
            prListValue: '',
            prCreateValue: 'https://github.com/test/repo/pull/77',
          });

          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('pr: pr #77 (created)');
          expect(result.stdout).not.toContain('hint:');
          expect(result.stdout).toMatchSnapshot();
          expect(result.stderr).toMatchSnapshot();
        });
      });
      when(
        `[t${index + 2}] the hint lands ${stderrHint} the url, under --output json`,
        () => {
          then('the json names pr #77 (created), with no hint in it', () => {
            const { result } = runPushBesideGhHint({
              stderrHint,
              prListValue: '',
              prCreateValue: 'https://github.com/test/repo/pull/77',
              outputJson: true,
            });

            expect(result.exitCode).toBe(0);
            const json = JSON.parse(result.stdout);
            expect(json.pr).toEqual('ok');
            expect(json.pr_status).toEqual('pr #77 (created)');
            expect(result.stdout).not.toContain('hint:');
            expect(result.stdout).toMatchSnapshot();
          });
        },
      );
    });
  });

  given(
    '[case44] gh exits 0 on pr list, but its value is not a pr number',
    () => {
      when('[t0] the push runs', () => {
        then(
          'it fails loud, never passes the value on as a pr, and never creates one',
          () => {
            const { result, ghCalls } = runPushBesideGhHint({
              stderrHint: 'after',
              prListValue: 'a pr number went here, once',
              prCreateValue: null,
            });

            // a MalfunctionError header exits 1, never the 2 a ConstraintError carries
            expect(result.exitCode).toBe(1);
            expect(result.stdout).toContain(
              'MalfunctionError: could not read the pr number gh printed',
            );
            expect(result.stdout).not.toMatch(/pr #\d+/);
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
            // the refusal rides both streams, as its peer failure cases pin
            expect(result.stderr).toContain('MalfunctionError');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case45] gh prints a long, two-line value on pr list, a number on its last line',
    () => {
      when('[t0] the push runs', () => {
        then(
          'the refusal leaf stays one line, cut at 80 chars with a mark, and the number is never read as a pr',
          () => {
            const { result, ghCalls } = runPushBesideGhHint({
              stderrHint: 'before',
              prListValue:
                'a banner line that runs on past the eighty char cut, so the excerpt ends in a mark\n55',
              prCreateValue: null,
            });

            expect(result.exitCode).toBe(1);
            // the cause rides the child branch under the refusal header
            const lines = result.stdout.split('\n');
            const leaf =
              lines[
                lines.findIndex((line) => line.includes('MalfunctionError')) + 1
              ];
            expect(leaf).toBeDefined();
            expect(leaf).toMatch(/…$/);
            expect(result.stdout).not.toMatch(/pr #\d+/);
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
            // the refusal rides both streams, as its peer failure cases pin
            expect(result.stderr).toContain('MalfunctionError');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case46] gh pr list fails for a cause that is not auth (a 502)',
    () => {
      when('[t0] the push runs', () => {
        then(
          'it fails loud with the cause, exit 1, and never creates a pr over one that may exist',
          () => {
            const { result, ghCalls } = runPushBesideGhHint({
              stderrHint: 'after',
              prListValue: '',
              prCreateValue: null,
              prListFault:
                'HTTP 502: Bad Gateway (https://api.github.com/graphql)',
            });

            expect(result.exitCode).toBe(1);
            expect(result.stdout).toContain(
              'MalfunctionError: could not list the prs for this branch',
            );
            expect(result.stdout).toContain('HTTP 502: Bad Gateway');
            expect(result.stdout).not.toMatch(/pr #\d+/);
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
            // the refusal rides both streams, as its peer failure cases pin
            expect(result.stderr).toContain('MalfunctionError');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
      when('[t1] the push runs under --output json', () => {
        then(
          'the json says pr error, and the exit is 1, never the constraint exit 2',
          () => {
            const { result, ghCalls } = runPushBesideGhHint({
              stderrHint: 'after',
              prListValue: '',
              prCreateValue: null,
              prListFault:
                'HTTP 502: Bad Gateway (https://api.github.com/graphql)',
              outputJson: true,
            });

            expect(result.exitCode).toBe(1);
            const json = JSON.parse(result.stdout);
            expect(json.pr).toEqual('error');
            expect(json.pr_status).toContain(
              'could not list the prs for this branch',
            );
            ghCalls.forEach((call) => expect(call).toMatch(/^pr list /));
            expect(result.stdout).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case48] gh pr create fails for a cause that is not auth, beside its hint',
    () => {
      (['before', 'after'] as const).forEach((stderrHint, index) => {
        when(`[t${index}] the hint lands ${stderrHint} the fault`, () => {
          then('the pr leaf names the cause, never the hint', () => {
            const { result } = runPushBesideGhHint({
              stderrHint,
              prListValue: '',
              prCreateValue: null,
              prCreateFault:
                'GraphQL: Changes must be made through a pull request (createPullRequest)',
            });

            expect(result.exitCode).toBe(2);
            // the cause rides the child branch under the pr status
            const lines = result.stdout.split('\n');
            const leaf =
              lines[
                lines.findIndex((line) => line.includes('pr creation failed')) +
                  1
              ];
            expect(leaf).toContain(
              'Changes must be made through a pull request',
            );
            expect(leaf).not.toContain('hint:');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          });
        });
      });
    },
  );

  given(
    '[case47] gh pr list prints its hint, then fails for a cause that is not auth',
    () => {
      when('[t0] the push runs', () => {
        then(
          'the refusal names the cause, never the hint that came first',
          () => {
            const { result } = runPushBesideGhHint({
              stderrHint: 'before',
              prListValue: '',
              prCreateValue: null,
              prListFault:
                'HTTP 502: Bad Gateway (https://api.github.com/graphql)',
            });

            expect(result.exitCode).toBe(1);
            // the cause rides the child branch under the refusal header
            const lines = result.stdout.split('\n');
            const leaf =
              lines[
                lines.findIndex((line) => line.includes('MalfunctionError')) + 1
              ];
            expect(leaf).toContain('HTTP 502: Bad Gateway');
            expect(leaf).not.toContain('hint:');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case29] --auth as-human, gh create fails for auth → guide via the create path',
    () => {
      when('[t0] pr list succeeds empty but pr create fails with a 401', () => {
        then(
          'the two-fix guide fires from the create path (distinct from case26 list path)',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: auth human create-fail'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });

            // .mock = fake gh — the login lists fine (so the list-path guard passes),
            // but pr create hits an expired-credential 401. this exercises the
            // create-path auth guard (push.sh:457), the sibling of case26's
            // list-path guard (push.sh:417). fail loud on any GH_TOKEN leak.
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ -n "$GH_TOKEN" ]]; then
  echo "unexpected GH_TOKEN override under as-human" >&2
  exit 3
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "HTTP 401: Bad credentials" >&2
  exit 1
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            // .mock = fake git push success so we reach the pr-open step (un-gated push)
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            // caller must fix: the create-path auth guard fired the two-fix guide
            expect(result.exitCode).toBe(2);
            expect(result.stderr).toContain('no usable gh credential');
            expect(result.stderr).toContain('gh auth login');
            expect(result.stderr).toContain(
              'rhx keyrack unlock --owner ehmpath --env prep',
            );
            // tree mode delivers the guide on both streams per skill-output-streams
            expect(result.stdout).toContain('no usable gh credential');
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case31] --help short-circuits before any keyrack fetch', () => {
    when('[t0] a fake rhachet records if it is ever called', () => {
      then('--help exits 0 with usage and never touches keyrack', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: help fast path'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
        });

        // replace the node_modules symlink with a real dir that carries a fake
        // rhachet. the fetch calls "$repo_root/node_modules/.bin/rhachet" by
        // absolute path, so this shadows the real binary. the fake drops a
        // sentinel when invoked — if --help ever reached fetch_github_token,
        // the sentinel would appear. this clamps the most-repeated blocker
        // (identity-fetch used to block --help) per rule.require.test-covered-repairs.
        // .mock = fake rhachet (keyrack communicator boundary) — no real keyrack in temp repo
        const sentinel = path.join(tempDir, 'rhachet-was-called');
        const nodeModulesLink = path.join(tempDir, 'node_modules');
        fs.rmSync(nodeModulesLink, { recursive: true, force: true });
        const fakeNodeBin = path.join(tempDir, 'node_modules', '.bin');
        fs.mkdirSync(fakeNodeBin, { recursive: true });
        fs.writeFileSync(
          path.join(fakeNodeBin, 'rhachet'),
          `#!/bin/bash
echo called > "${sentinel}"
exit 1
`,
        );
        fs.chmodSync(path.join(fakeNodeBin, 'rhachet'), '755');

        const result = runPush({ tempDir, pushArgs: ['--help'] });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('usage: git.commit.push');
        expect(result.stdout).toContain(
          '--auth as-ehmpath|as-ehmpath-via-keyrack|as-ehmpath-via-ambient|as-human|as-ambient',
        );
        // the decisive assertion: --help never invoked keyrack
        expect(fs.existsSync(sentinel)).toBe(false);
        // lock the human-visible --help contract so a reworded or dropped flag
        // cannot ship undetected (rule.require.contract-snapshot-exhaustiveness)
        expect(result.stdout).toMatchSnapshot();
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given(
    '[case32] EXTERNAL_CALL_TIMEOUT bounds a stalled keyrack so the guide still fires',
    () => {
      when('[t0] rhachet hangs, but the timeout is lowered to 1s', () => {
        then('the fetch is bounded and the as-human guide fires fast', () => {
          const tempDir = setupTempRepo({
            meterState: { uses: 3, held: true },
            branch: 'turtle/feature',
            commits: ['feat: bounded keyrack timeout'],
            commitAuthor: {
              name: 'seaturtle[bot]',
              email: 'seaturtle@ehmpath.com',
            },
          });

          // .mock = fake git push success so we reach the token step (un-gated push)
          const fakeBinDir = path.join(tempDir, '.fakebin');
          fs.mkdirSync(fakeBinDir, { recursive: true });
          fs.writeFileSync(
            path.join(fakeBinDir, 'git'),
            `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
          );
          fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

          // shadow node_modules/.bin/rhachet with a binary that HANGS (sleep 10)
          // and LOGS its own invocation first.
          //
          // 🔴 .why the CALL LOG is the clamp = the three asserts below are NOT
          //        teeth on their own, and a prior comment here claimed they
          //        were. the fake exits ZERO, so with the `timeout` wrapper
          //        removed each call merely completes after ~10s, emits no
          //        bytes, and the skill takes the SAME empty-token path —
          //        exit 2, same guide, same text. the clamp passed with the
          //        bound regressed, which is the test-side failhide
          //        `rule.forbid.failhide` forbids.
          //
          // ⇒ 🎯 what DOES differ is the CALL COUNT, and it differs by the exit
          //        code rather than by the clock:
          //          bounded   → `timeout` kills it → keyrack_exit=124 → the
          //                      unlock FALLBACK runs → 3 calls
          //          unbounded → the fake exits 0    → keyrack_exit=0   → the
          //                      fallback is SKIPPED → 1 call
          //
          // ⇒ so `3` is reachable only when the bound fires. the fake appends
          //        BEFORE it sleeps, so every attempted call is recorded even
          //        though each is killed mid-sleep. no clock is consulted.
          //
          // .note = this is the push-side equivalent of the sponsor stall
          //         clamp's `exit 124` assert, which is only reachable when the
          //         timeout kills the child. the two now bite the same way.
          // .mock = fake rhachet (keyrack communicator boundary) — hangs to prove the fetch timeout bound
          const nodeModulesLink = path.join(tempDir, 'node_modules');
          fs.rmSync(nodeModulesLink, { recursive: true, force: true });
          const fakeNodeBin = path.join(tempDir, 'node_modules', '.bin');
          fs.mkdirSync(fakeNodeBin, { recursive: true });
          const keyrackCallLog = path.join(tempDir, 'keyrack.calls.log');
          fs.writeFileSync(
            path.join(fakeNodeBin, 'rhachet'),
            `#!/bin/bash
echo "call" >> "${keyrackCallLog}"
sleep 10
exit 0
`,
          );
          fs.chmodSync(path.join(fakeNodeBin, 'rhachet'), '755');

          const result = runPush({
            tempDir,
            pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
            env: {
              PATH: `${fakeBinDir}:${process.env.PATH}`,
              EXTERNAL_CALL_TIMEOUT: '1',
            },
          });

          // the fetch stalled but was bounded → the same empty-token guide fires
          expect(result.exitCode).toBe(2);
          expect(result.stderr).toContain('found no ehmpath token');
          expect(result.stderr).toContain(
            'rhx git.commit.push --mode apply --auth as-human',
          );

          // 🔴 the teeth: 3 attempted calls proves `timeout` killed the first
          //    one (exit 124), which is the ONLY route to the unlock fallback.
          //    an unbounded fetch reaches 1 call and stops.
          const keyrackCalls = fs
            .readFileSync(keyrackCallLog, 'utf-8')
            .split('\n')
            .filter((line) => line === 'call');
          expect(keyrackCalls).toHaveLength(3);
          // lock the guide output under the timeout variant; the stalled fake
          // emits no fetch-error detail, so both streams are deterministic
          expect(result.stdout).toMatchSnapshot();
          expect(result.stderr).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case33] a threaded (prefetched) token is reused — no second keyrack fetch',
    () => {
      when(
        '[t0] SEATURTLE_PR_TOKEN_PREFETCHED=1 with a threaded token value',
        () => {
          then(
            'push.sh opens the pr with the threaded token and never fetches',
            () => {
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: threaded token reuse'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              // shadow node_modules/.bin/rhachet with a fake that drops a sentinel
              // whenever it is called. this locks the token-threading contract
              // (set.sh → push.sh via SEATURTLE_PR_TOKEN_*): a composed --push must
              // perform exactly ONE keyrack fetch (in set.sh), so push.sh — given a
              // prefetched token — must NOT fetch again. if a future change dropped
              // the reuse, push.sh would call rhachet and the sentinel would appear,
              // silently reopening the double-fetch/identity-divergence window
              // (rule.require.test-covered-repairs).
              // .mock = fake rhachet (keyrack communicator boundary) — sentinel proves push.sh never re-fetches
              const sentinel = path.join(tempDir, 'rhachet-was-called');
              const nodeModulesLink = path.join(tempDir, 'node_modules');
              fs.rmSync(nodeModulesLink, { recursive: true, force: true });
              const fakeNodeBin = path.join(tempDir, 'node_modules', '.bin');
              fs.mkdirSync(fakeNodeBin, { recursive: true });
              fs.writeFileSync(
                path.join(fakeNodeBin, 'rhachet'),
                `#!/bin/bash
echo called >> "${sentinel}"
exit 1
`,
              );
              fs.chmodSync(path.join(fakeNodeBin, 'rhachet'), '755');

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake git push success so we reach the pr-open step (un-gated push)
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              // .mock = fake gh — the pr opens. it also proves the THREADED token reached
              // the pr op: under as-ehmpath, run_gh sets GH_TOKEN to the token, so
              // the fake fails loud if GH_TOKEN is not the exact threaded value.
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$GH_TOKEN" != "ghp_threadedfake" ]]; then
  echo "expected the threaded token as GH_TOKEN, got: $GH_TOKEN" >&2
  exit 3
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/42"
  exit 0
fi
exit 1
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  // the token set.sh would have threaded (a pat → standard
                  // seaturtle identity, matching the commit author above)
                  SEATURTLE_PR_TOKEN_PREFETCHED: '1',
                  SEATURTLE_PR_TOKEN_VALUE: 'ghp_threadedfake',
                },
              });

              // the pr opened with the threaded token
              expect(result.exitCode).toBe(0);
              expect(result.stdout).toContain('pr #42 (created)');
              // the decisive lock: push.sh reused the threaded token, so rhachet
              // (the keyrack communicator) was never called for a second fetch
              expect(fs.existsSync(sentinel)).toBe(false);
              // lock the composed-success contract (git.commit.set reads this
              // tree); both streams are deterministic on this path
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case35] identity-sync guard fires when the token identity ≠ the commit author',
    () => {
      when(
        '[t0] HEAD is a standard seaturtle commit, but the token is an app-bot (ghs_)',
        () => {
          then(
            'the pr-open is refused before any gh call (no 3rd contributor)',
            () => {
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                // the commit is authored by the STANDARD seaturtle identity
                commits: ['feat: identity mismatch guard'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake git push success so we reach the identity-sync guard
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              // .mock = fake gh — must NEVER be called: the guard exits before any pr op.
              // if it fires, the test fails loud on the unexpected pr output.
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
echo "gh should not be called once identities diverge" >&2
exit 99
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              // pass an APP-BOT token (ghs_ → ehm-a-seaturtle[bot]) that diverges
              // from the standard-seaturtle commit author above. a prefetched token
              // keeps the test hermetic (no real keyrack fetch) yet still exercises
              // the guard, which runs on both the prefetched and standalone paths.
              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                  SEATURTLE_PR_TOKEN_PREFETCHED: '1',
                  SEATURTLE_PR_TOKEN_VALUE: 'ghs_appbotfake',
                },
              });

              // the guard refused the pr-open as a caller-must-fix constraint
              expect(result.exitCode).toBe(2);
              expect(result.stdout).toContain(
                'pr-open identity out of sync with the commit author',
              );
              expect(result.stdout).toContain('3rd contributor on squash');
              // it names the as-human fix (the safe way to open the pr)
              expect(result.stdout).toContain(
                'rhx git.commit.push --mode apply --auth as-human',
              );
              // gh was never reached (no unexpected pr op leaked through)
              expect(result.stdout).not.toContain('gh should not be called');
              // lock both streams (rule.require.contract-snapshot-exhaustiveness)
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case36] a non-auth pr-open failure in json mode duplicates the error to stderr',
    () => {
      when(
        '[t0] pr create fails for a non-auth reason under --output json',
        () => {
          then(
            'stdout carries the json error AND stderr carries the same line',
            () => {
              // the json-mode counterpart of case27: on a failed pr-open, the json
              // error object must ride BOTH streams so a stderr-only consumer (ci
              // log scan, hook) still sees the failure (rule.require.skill-output-streams).
              // as-human keeps this off the keyrack fetch so the pr-create path is
              // reached directly.
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: json non-auth failure'],
                commitAuthor: {
                  name: 'seaturtle[bot]',
                  email: 'seaturtle@ehmpath.com',
                },
              });

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake gh: login is fine (pr list works), but pr create fails for a
              // clearly non-auth reason (branch protection)
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "GraphQL: Changes must be made through a pull request; required status checks are expected (createPullRequest)" >&2
  exit 1
fi
exit 1
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              // .mock = fake git push success so we reach the pr-open step (un-gated push)
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              const result = runPush({
                tempDir,
                pushArgs: [
                  '--mode',
                  'apply',
                  '--auth',
                  'as-human',
                  '--output',
                  'json',
                ],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                },
              });

              // a failed pr-open is a caller-must-fix constraint (exit 2)
              expect(result.exitCode).toBe(2);
              // stdout carries the machine-readable error object
              expect(result.stdout).toContain('"pr":"error"');
              expect(result.stdout).toContain('pr creation failed');
              // the decisive lock: the SAME json line is duplicated to stderr so a
              // stderr-only consumer sees the failure, not just the exit code
              expect(result.stderr).toContain('"pr":"error"');
              expect(result.stderr).toContain('pr creation failed');
              // lock both streams (rule.require.contract-snapshot-exhaustiveness)
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case37] a standalone as-ehmpath fetch runs the strong graphql identity assert',
    () => {
      when(
        '[t0] the freshly-fetched ghs_ token maps to a DIFFERENT app bot id',
        () => {
          then(
            'the graphql-verified assert fails loud (exit 2), gh never opens a pr',
            () => {
              // r11#1: the identity-sync guarantee is recomposed onto push.sh's
              // STANDALONE fetch, not only set.sh. the local name check (:432)
              // can't catch a ghs_ token rotated to a different app installation
              // (same prefix, different bot id) — assert_token_identity_in_sync
              // verifies the live bot id via graphql. this proves the assert is
              // wired into the standalone fetch path (rule.require.test-covered-repairs).
              const tempDir = setupTempRepo({
                meterState: { uses: 3, held: true },
                branch: 'turtle/feature',
                commits: ['feat: standalone fetch identity assert'],
                commitAuthor: {
                  name: 'ehm-a-seaturtle[bot]',
                  email:
                    '295111357+ehm-a-seaturtle[bot]@users.noreply.github.com',
                },
              });

              // shadow node_modules/.bin/rhachet: a healthy keyrack that hands
              // back a ghs_ (app) token as json — so push.sh takes the STANDALONE
              // fetch path (no threaded token) and then must verify it
              // .mock = fake rhachet (keyrack communicator boundary) — hands back a ghs_ app token as json
              const nodeModulesLink = path.join(tempDir, 'node_modules');
              fs.rmSync(nodeModulesLink, { recursive: true, force: true });
              const fakeNodeBin = path.join(tempDir, 'node_modules', '.bin');
              fs.mkdirSync(fakeNodeBin, { recursive: true });
              fs.writeFileSync(
                path.join(fakeNodeBin, 'rhachet'),
                `#!/bin/bash
echo '{"grant":{"key":{"secret":"ghs_appbotfake"}}}'
exit 0
`,
              );
              fs.chmodSync(path.join(fakeNodeBin, 'rhachet'), '755');

              const fakeBinDir = path.join(tempDir, '.fakebin');
              fs.mkdirSync(fakeBinDir, { recursive: true });

              // .mock = fake git push success so we reach the fetch + assert step
              fs.writeFileSync(
                path.join(fakeBinDir, 'git'),
                `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

              // .mock = fake gh: the graphql whoami returns a MISMATCHED bot id, so the
              // assert must fail loud. if any pr op is reached, the assert wrongly
              // passed — fail the test loudly.
              fs.writeFileSync(
                path.join(fakeBinDir, 'gh'),
                `#!/bin/bash
if [[ "$1" == "api" && "$2" == "graphql" ]]; then
  echo '{"data":{"viewer":{"login":"impostor[bot]","databaseId":999999}}}'
  exit 0
fi
if [[ "$1" == "pr" ]]; then
  echo "gh pr should not be reached — the identity assert should have exited" >&2
  exit 99
fi
exit 1
`,
              );
              fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

              const result = runPush({
                tempDir,
                pushArgs: ['--mode', 'apply', '--auth', 'as-ehmpath'],
                env: {
                  PATH: `${fakeBinDir}:${process.env.PATH}`,
                },
              });

              // the strong assert refused the token as a caller-must-fix constraint
              expect(result.exitCode).toBe(2);
              // the assert's loud reason reaches BOTH streams (a malfunction rides
              // stdout + stderr, not a silent-stdout dead end — skill-output-streams)
              expect(result.stderr).toContain('out of sync');
              expect(result.stderr).toContain('3rd contributor');
              expect(result.stdout).toContain('out of sync');
              expect(result.stdout).toContain('3rd contributor');
              // no pr op leaked past the assert
              expect(result.stdout).not.toContain('should not be reached');
              expect(result.stderr).not.toContain('should not be reached');
              // lock both streams (rule.require.contract-snapshot-exhaustiveness)
              expect(result.stdout).toMatchSnapshot();
              expect(result.stderr).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case40] the git push transport itself fails (non-fast-forward)',
    () => {
      when('[t0] apply mode, the un-gated push exits non-zero', () => {
        then(
          'the "git push failed" error rides BOTH streams with the raw cause, exit 1',
          () => {
            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: push-fail test'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });

            // .mock = fake git whose `push` fails like a real non-fast-forward
            // rejection; every other git subcommand execs the REAL binary so the
            // author/branch guards run for real. this drives push.sh's transport-
            // failure branch (push.sh:368), which a hermetic repo cannot otherwise
            // reach (no real remote to reject the push).
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'git'),
              `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git" >&2
  echo " ! [rejected]        HEAD -> turtle/feature (non-fast-forward)" >&2
  echo "error: failed to push some refs to 'github.com:test/repo.git'" >&2
  exit 1
fi
exec /usr/bin/git "$@"
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

            const result = runPush({
              tempDir,
              // as-human keeps the pr-open off keyrack; the push fails first
              // (un-gated), so the pr-open is never reached
              pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            // a transport failure is a malfunction (exit 1) — the commit is safe
            // locally, but the push could not complete
            expect(result.exitCode).toBe(1);
            // the headline rides BOTH streams (never stdout-silent) per
            // rule.require.skill-output-streams
            expect(result.stdout).toContain('git push failed');
            expect(result.stderr).toContain('git push failed');
            // the raw git cause follows on both streams so the human sees WHY
            expect(result.stdout).toContain('non-fast-forward');
            expect(result.stderr).toContain('non-fast-forward');
            // no pr-open ran — the push aborted before it
            expect(result.stdout).not.toContain('opened:');
            expect(result.stderr).not.toContain('opened:');
            // lock both streams (rule.require.contract-snapshot-exhaustiveness)
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  given(
    '[case41] a published branch, rewritten by a rebase, against a real bare origin',
    () => {
      when('[t0] apply mode pushes the rewritten history', () => {
        then(
          'the lease-guarded force push lands the rewrite on origin, exit 0',
          () => {
            // a real bare origin: the transport under test is the real git push
            const remoteDir = genTempDir({ slug: 'git-commit-push-rewrite' });
            spawnSync('git', ['init', '--bare'], { cwd: remoteDir });

            const tempDir = setupTempRepo({
              meterState: { uses: 3, held: true },
              branch: 'turtle/feature',
              commits: ['feat: rewrite test'],
              commitAuthor: {
                name: 'seaturtle[bot]',
                email: 'seaturtle@ehmpath.com',
              },
            });
            spawnSync('git', ['remote', 'add', 'origin', remoteDir], {
              cwd: tempDir,
            });

            // pin `main` at the base commit: the first branch name follows the host's
            // init.defaultBranch, so a runner that names it otherwise would lack `main`
            // (a no-op where `main` already sits there)
            spawnSync('git', ['branch', 'main', 'HEAD~1'], { cwd: tempDir });

            // publish main and the feature branch, as a prior push would
            spawnSync('git', ['push', 'origin', 'main'], { cwd: tempDir });
            spawnSync('git', ['push', '-u', 'origin', 'turtle/feature'], {
              cwd: tempDir,
            });
            const shaPublished = spawnSync(
              'git',
              ['rev-parse', 'origin/turtle/feature'],
              { cwd: tempDir, encoding: 'utf-8' },
            ).stdout.trim();

            // main moves on, and the feature branch rebases onto it
            spawnSync('git', ['checkout', 'main'], { cwd: tempDir });
            fs.writeFileSync(path.join(tempDir, 'main-next.txt'), 'next');
            spawnSync('git', ['add', 'main-next.txt'], { cwd: tempDir });
            spawnSync('git', ['commit', '-m', 'chore: main moves on'], {
              cwd: tempDir,
            });
            spawnSync('git', ['push', 'origin', 'main'], { cwd: tempDir });
            spawnSync('git', ['checkout', 'turtle/feature'], { cwd: tempDir });
            spawnSync('git', ['rebase', 'main'], { cwd: tempDir });
            const shaRewritten = spawnSync('git', ['rev-parse', 'HEAD'], {
              cwd: tempDir,
              encoding: 'utf-8',
            }).stdout.trim();

            // the rewrite does not fast-forward from what origin holds, so a
            // plain push would refuse it
            expect(shaRewritten).not.toEqual(shaPublished);
            const fastForward = spawnSync(
              'git',
              ['merge-base', '--is-ancestor', shaPublished, shaRewritten],
              { cwd: tempDir },
            );
            expect(fastForward.status).toBe(1);

            // .mock = fake gh for the pr-open alone; github is unreachable here.
            //         the push itself runs against the real bare origin
            const fakeBinDir = path.join(tempDir, '.fakebin');
            fs.mkdirSync(fakeBinDir, { recursive: true });
            fs.writeFileSync(
              path.join(fakeBinDir, 'gh'),
              `#!/bin/bash
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
elif [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/78"
  exit 0
fi
exit 1
`,
            );
            fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');

            const result = runPush({
              tempDir,
              pushArgs: ['--mode', 'apply', '--auth', 'as-human'],
              env: {
                PATH: `${fakeBinDir}:${process.env.PATH}`,
              },
            });

            // the rewrite lands: origin now holds the rebased commit
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('cowabunga');
            const shaOnOrigin = spawnSync(
              'git',
              ['rev-parse', 'refs/heads/turtle/feature'],
              { cwd: remoteDir, encoding: 'utf-8' },
            ).stdout.trim();
            expect(shaOnOrigin).toEqual(shaRewritten);
            expect(result.stdout).toMatchSnapshot();
            expect(result.stderr).toMatchSnapshot();
          },
        );
      });
    },
  );

  /**
   * .what = a push whose keyrack and ambient gh login are both stubbed
   * .why  = the ambient spot reads `git config user.email`, `gh auth token`, and
   *         the graphql viewer login; each is driven here, never the real gh
   * .mock = fake rhachet (keyrack), fake gh (auth token, graphql viewer, pr
   *         list, pr create), fake git push. every other git call is real, so
   *         the repo's own git email is the one the walk reads
   */
  const runAmbientPush = (input: {
    authArgs: string[];
    keyrack: 'granted' | 'locked';
    gitEmail: string;
    ghLogin: string | null; // null = gh has no stored login
    keyrackTokenRefused?: boolean; // github answers 401 to the keyrack token
    keyrackTokenOutage?: boolean; // github answers 502 to the keyrack token
  }) => {
    const tempDir = setupTempRepo({
      meterState: { uses: 3, held: true },
      branch: 'turtle/feature',
      commits: ['feat: add swell period to the wave report'],
      commitAuthor: { name: 'seaturtle[bot]', email: 'seaturtle@ehmpath.com' },
      fakeRhachet:
        input.keyrack === 'granted'
          ? `#!/bin/bash
echo '{"status":"granted","grant":{"key":{"secret":"ghp_keyrack_token"}}}'
exit 0
`
          : `#!/bin/bash
echo '{"status":"locked","slug":"ehmpathy.prep.EHMPATHY_SEATURTLE_GITHUB_TOKEN"}'
exit 2
`,
    });
    configureTestGitUser({ cwd: tempDir, email: input.gitEmail });

    const fakeBinDir = path.join(tempDir, '.fakebin');
    fs.mkdirSync(fakeBinDir, { recursive: true });
    fs.writeFileSync(
      path.join(fakeBinDir, 'gh'),
      `#!/bin/bash
echo "GH_TOKEN=\${GH_TOKEN:-} $*" >> "${fakeBinDir}/gh.calls.log"
if [[ "$1" == "auth" && "$2" == "token" ]]; then
  ${input.ghLogin === null ? 'echo "no oauth token found for github.com" >&2; exit 1' : 'echo "gho_ambient_token"; exit 0'}
fi
if [[ "$1" == "api" && "$2" == "graphql" ]]; then
  ${input.keyrackTokenRefused ? 'if [[ "${GH_TOKEN:-}" == "ghp_keyrack_token" ]]; then echo "HTTP 401: Bad credentials" >&2; exit 1; fi' : ''}
  ${input.keyrackTokenOutage ? 'if [[ "${GH_TOKEN:-}" == "ghp_keyrack_token" ]]; then echo "HTTP 502: Bad Gateway" >&2; exit 1; fi' : ''}
  echo "${input.ghLogin ?? ''}"
  exit 0
fi
if [[ "$1" == "pr" && "$2" == "list" ]]; then
  echo ""
  exit 0
fi
if [[ "$1" == "pr" && "$2" == "create" ]]; then
  echo "https://github.com/test/repo/pull/91"
  exit 0
fi
exit 1
`,
    );
    fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');
    fs.writeFileSync(
      path.join(fakeBinDir, 'git'),
      `#!/bin/bash
if [[ "$1" == "push" ]]; then
  echo "To github.com:test/repo.git"
  exit 0
fi
exec /usr/bin/git "$@"
`,
    );
    fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

    const result = runPush({
      tempDir,
      pushArgs: ['--mode', 'apply', ...input.authArgs],
      env: {
        PATH: `${fakeBinDir}:${process.env.PATH}`,
        EHMPATH_GH_STUB: '1',
      },
    });
    const ghCallsPath = path.join(fakeBinDir, 'gh.calls.log');
    const ghCalls = fs.existsSync(ghCallsPath)
      ? fs.readFileSync(ghCallsPath, 'utf-8')
      : '';
    return { ...result, ghCalls };
  };

  given('[case50] --auth as-ehmpath falls to an ambient robot login', () => {
    when(
      '[t0] keyrack locked, ehmpath email, gh logged in as ehm-seaturtle',
      () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: [],
            keyrack: 'locked',
            gitEmail: '259600029+ehm-seaturtle@users.noreply.github.com',
            ghLogin: 'ehm-seaturtle',
          }),
        );
        then('the pr opens under the ambient token, and names the spot', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('opened: as-ehmpath (via ambient)');
          expect(result.ghCalls).toContain(
            'GH_TOKEN=gho_ambient_token pr create',
          );
          expect(result.stdout).toMatchSnapshot();
        });
      },
    );
    when(
      '[t1] keyrack locked, ehmpath email, gh logged in as ehm-a-seaturtle[bot]',
      () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: ['--auth', 'as-ehmpath'],
            keyrack: 'locked',
            gitEmail: 'seaturtle@ehmpath.com',
            ghLogin: 'ehm-a-seaturtle[bot]',
          }),
        );
        then('the pr opens under the ambient token', () => {
          expect(result.exitCode).toBe(0);
          expect(result.ghCalls).toContain(
            'GH_TOKEN=gho_ambient_token pr create',
          );
          expect(result.stdout).toMatchSnapshot();
        });
      },
    );
  });

  given('[case51] --auth as-ehmpath refuses a person ambient login', () => {
    when('[t0] keyrack locked, ehmpath email, gh logged in as bert', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: [],
          keyrack: 'locked',
          gitEmail: 'bert@ehmpath.com',
          ghLogin: 'bert',
        }),
      );
      then(
        'the commit is pushed, the pr open stops, and both spots are named',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('keyrack: not granted (locked)');
          expect(result.stdout).toContain(
            'ambient: gh login bert is not an ehmpath robot login',
          );
          // the default, on an ehmpath box, never falls to as-human: it names
          // as-ambient as the on-purpose gh-login path
          expect(result.stdout).toContain(
            'the default auth (no --auth) found no ehmpath token',
          );
          expect(result.stdout).toContain(
            'rhx git.commit.push --mode apply --auth as-ambient',
          );
          expect(result.ghCalls).not.toContain('pr create');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
    when('[t1] keyrack locked, a human email', () => {
      // contract replaced: the default now falls to as-human on a human box
      // ([t3]); an explicit as-ehmpath keeps the refusal this case proves
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ehmpath'],
          keyrack: 'locked',
          gitEmail: 'bert@surfschool.example',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('the ambient spot misses at the email; gh is never read', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'ambient: git config user.email = bert@surfschool.example, not an ehmpath email',
        );
        expect(result.ghCalls).not.toContain('auth token');
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t2] keyrack locked, ehmpath email, gh has no login', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: [],
          keyrack: 'locked',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: null,
        }),
      );
      then('the ambient line says gh has no login', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'ambient: ehmpath email, but gh has no login',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t3] no --auth, keyrack locked, a human email', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: [],
          keyrack: 'locked',
          gitEmail: 'bert@surfschool.example',
          ghLogin: 'bert',
        }),
      );
      then('the default walks as-ehmpath, then opens the pr as-human', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'opened: as-human (gh cli login, fallback)',
        );
        // as-human opens the pr under the gh login, with no token override
        expect(result.ghCalls).toContain('GH_TOKEN= pr create');
        expect(result.stdout).toMatchSnapshot();
      });
      then('the fall names both spot misses, one line each', () => {
        const lines = result.stdout.split('\n');
        const at = lines.findIndex((line) =>
          line.includes('opened: as-human (gh cli login, fallback)'),
        );
        expect(lines[at + 1]).toMatch(/^ {3}│ {2}├─ keyrack: not granted/);
        expect(lines[at + 2]).toBe(
          '   │  └─ ambient: git config user.email = bert@surfschool.example, not an ehmpath email',
        );
      });
    });
  });

  given(
    '[case55] github refuses the keyrack token (a stale robot token)',
    () => {
      when(
        '[t0] no --auth, an ehmpath email, gh logged in as ehm-seaturtle',
        () => {
          const result = useThen('the push runs', async () =>
            runAmbientPush({
              authArgs: [],
              keyrack: 'granted',
              keyrackTokenRefused: true,
              gitEmail: 'seaturtle@ehmpath.com',
              ghLogin: 'ehm-seaturtle',
            }),
          );
          then(
            'the walk moves on, and the ambient robot login opens the pr',
            () => {
              expect(result.exitCode).toBe(0);
              expect(result.stdout).toContain(
                'opened: as-ehmpath (via ambient)',
              );
              expect(result.ghCalls).toContain(
                'GH_TOKEN=gho_ambient_token pr create',
              );
              expect(result.ghCalls).not.toContain(
                'GH_TOKEN=ghp_keyrack_token pr',
              );
              expect(result.stdout).toMatchSnapshot();
            },
          );
        },
      );
      when('[t1] no --auth, a human email', () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: [],
            keyrack: 'granted',
            keyrackTokenRefused: true,
            gitEmail: 'bert@surfschool.example',
            ghLogin: 'bert',
          }),
        );
        then('the default never stops: the pr opens as-human', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain(
            'opened: as-human (gh cli login, fallback)',
          );
          expect(result.ghCalls).toContain('GH_TOKEN= pr create');
          expect(result.stdout).toMatchSnapshot();
        });
        then(
          'the fall names the refusal and the email miss, one line each',
          () => {
            expect(result.stdout).toContain(
              '   │  ├─ keyrack: granted, but github refused the token: HTTP 401: Bad credentials',
            );
            expect(result.stdout).toContain(
              '   │  └─ ambient: git config user.email = bert@surfschool.example, not an ehmpath email',
            );
          },
        );
      });
      when('[t2] --auth as-ehmpath-via-keyrack, an ehmpath email', () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: ['--auth', 'as-ehmpath-via-keyrack'],
            keyrack: 'granted',
            keyrackTokenRefused: true,
            gitEmail: 'seaturtle@ehmpath.com',
            ghLogin: 'ehm-seaturtle',
          }),
        );
        then('the pin refuses and names the refusal', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'keyrack: granted, but github refused the token: HTTP 401: Bad credentials',
          );
          // a refused token is stale: the guide names a refill, never an unlock
          expect(result.stdout).toContain(
            'rhx keyrack fill --owner ehmpath --env prep --key EHMPATHY_SEATURTLE_GITHUB_TOKEN --refresh',
          );
          expect(result.stdout).not.toContain('rhx keyrack unlock');
          expect(result.ghCalls).not.toContain('pr create');
          expect(result.stdout).toMatchSnapshot();
        });
      });
      when(
        '[t3] --auth as-ehmpath-via-keyrack, github answers the keyrack check with a 5xx',
        () => {
          const result = useThen(
            'the push runs, as tree and as json',
            async () => ({
              tree: runAmbientPush({
                authArgs: ['--auth', 'as-ehmpath-via-keyrack'],
                keyrack: 'granted',
                keyrackTokenOutage: true,
                gitEmail: 'seaturtle@ehmpath.com',
                ghLogin: 'ehm-seaturtle',
              }),
              json: runAmbientPush({
                authArgs: [
                  '--auth',
                  'as-ehmpath-via-keyrack',
                  '--output',
                  'json',
                ],
                keyrack: 'granted',
                keyrackTokenOutage: true,
                gitEmail: 'seaturtle@ehmpath.com',
                ghLogin: 'ehm-seaturtle',
              }),
            }),
          );
          then(
            'the guide names a rerun, and neither an unlock nor a fill',
            () => {
              expect(result.tree.exitCode).toBe(2);
              expect(result.tree.stdout).toContain(
                'keyrack: granted, but github could not be asked: HTTP 502: Bad Gateway',
              );
              expect(result.tree.stdout).toContain(
                'rhx git.commit.push --mode apply --auth as-ehmpath-via-keyrack',
              );
              expect(result.tree.stdout).not.toContain('rhx keyrack unlock');
              expect(result.tree.stdout).not.toContain('rhx keyrack fill');
              expect(result.tree.stdout).toMatchSnapshot();
            },
          );
          then('the json error names the rerun, and no keyrack fix', () => {
            expect(result.json.exitCode).toBe(2);
            expect(result.json.stdout).toContain('github could not be asked');
            expect(result.json.stdout).toContain(
              'retry: rhx git.commit.push --mode apply --auth as-ehmpath-via-keyrack, after a pause',
            );
            expect(result.json.stdout).not.toContain('unlock');
            expect(result.json.stdout).not.toContain('fill');
          });
        },
      );
    },
  );

  given('[case54] --auth as-human and as-ambient on an ehmpath box', () => {
    when('[t0] --auth as-human, ehmpath email', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-human'],
          keyrack: 'locked',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('it refuses, names as-ambient, and calls no gh', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('--auth as-human refused: this box');
        expect(result.stdout).toContain('--auth as-ambient');
        expect(result.ghCalls).toEqual('');
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t1] --auth as-ambient, ehmpath email', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ambient'],
          keyrack: 'locked',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('the pr opens under the gh login, on purpose', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('opened: as-ambient (gh cli login)');
        expect(result.ghCalls).toContain('GH_TOKEN= pr create');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case52] the explicit via- values read one spot each', () => {
    when('[t0] --auth as-ehmpath-via-keyrack, keyrack granted', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ehmpath-via-keyrack'],
          keyrack: 'granted',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('the keyrack token opens the pr; ambient is never read', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'opened: as-ehmpath-via-keyrack (via keyrack)',
        );
        expect(result.ghCalls).not.toContain('auth token');
        expect(result.ghCalls).toContain(
          'GH_TOKEN=ghp_keyrack_token pr create',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t1] --auth as-ehmpath-via-keyrack, keyrack locked', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ehmpath-via-keyrack'],
          keyrack: 'locked',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('the miss names keyrack alone; it never falls to ambient', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('keyrack: not granted (locked)');
        expect(result.stdout).not.toContain('ambient:');
        expect(result.ghCalls).not.toContain('auth token');
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t2] --auth as-ehmpath-via-ambient, keyrack granted', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ehmpath-via-ambient'],
          keyrack: 'granted',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'ehm-seaturtle',
        }),
      );
      then('the ambient token opens the pr; keyrack is never read', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'opened: as-ehmpath-via-ambient (via ambient)',
        );
        expect(result.ghCalls).toContain(
          'GH_TOKEN=gho_ambient_token pr create',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
    when('[t3] --auth as-ehmpath-via-ambient, a person gh login', () => {
      const result = useThen('the push runs', async () =>
        runAmbientPush({
          authArgs: ['--auth', 'as-ehmpath-via-ambient'],
          keyrack: 'granted',
          gitEmail: 'seaturtle@ehmpath.com',
          ghLogin: 'bert',
        }),
      );
      then(
        'the miss names the ambient spot alone; the fix names via-keyrack',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).not.toContain('keyrack: not granted');
          expect(result.stdout).toContain(
            'ambient: gh login bert is not an ehmpath robot login',
          );
          expect(result.stdout).toContain('--auth as-ehmpath-via-keyrack');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });
    when(
      '[t4] --auth as-ehmpath-via-ambient misses under --output json',
      () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: ['--auth', 'as-ehmpath-via-ambient', '--output', 'json'],
            keyrack: 'granted',
            gitEmail: 'seaturtle@ehmpath.com',
            ghLogin: 'bert',
          }),
        );
        then('the json retry names via-keyrack, never a keyrack unlock', () => {
          expect(result.exitCode).toBe(2);
          const parsed: { status: string; error: string } = JSON.parse(
            result.stdout,
          );
          expect(parsed.error).toContain(
            'retry: rhx git.commit.push --mode apply --auth as-ehmpath-via-keyrack',
          );
          expect(parsed.error).not.toContain('unlock keyrack');
          expect(parsed).toMatchSnapshot();
        });
      },
    );
    when(
      '[t5] --auth as-ehmpath-via-keyrack misses under --output json',
      () => {
        const result = useThen('the push runs', async () =>
          runAmbientPush({
            authArgs: ['--auth', 'as-ehmpath-via-keyrack', '--output', 'json'],
            keyrack: 'locked',
            gitEmail: 'seaturtle@ehmpath.com',
            ghLogin: 'ehm-seaturtle',
          }),
        );
        then('the json miss names keyrack alone and never reads gh', () => {
          expect(result.exitCode).toBe(2);
          const parsed: { status: string; error: string } = JSON.parse(
            result.stdout,
          );
          expect(parsed.error).toContain(
            '--auth as-ehmpath-via-keyrack found no ehmpath token',
          );
          expect(parsed.error).not.toContain('ambient:');
          expect(result.ghCalls).not.toContain('auth token');
          expect(parsed).toMatchSnapshot();
        });
      },
    );
  });

  given('[case53] a test that declares no gh stub never reads gh', () => {
    when('[t0] NODE_ENV=test, ehmpath email, no EHMPATH_GH_STUB', () => {
      then('the ambient spot refuses before gh runs', () => {
        const tempDir = setupTempRepo({
          meterState: { uses: 3, held: true },
          branch: 'turtle/feature',
          commits: ['feat: add swell period to the wave report'],
          commitAuthor: {
            name: 'seaturtle[bot]',
            email: 'seaturtle@ehmpath.com',
          },
          // .mock = fake rhachet (keyrack); .why = the keyrack answers locked, so the walk falls to the ambient spot
          fakeRhachet: `#!/bin/bash
echo '{"status":"locked"}'
exit 2
`,
        });
        configureTestGitUser({ cwd: tempDir, email: 'seaturtle@ehmpath.com' });
        const fakeBinDir = path.join(tempDir, '.fakebin');
        fs.mkdirSync(fakeBinDir, { recursive: true });
        // .mock = gh; .why = a call that reaches it proves the NODE_ENV=test guard failed, so it logs and exits 1
        // .real = keyrack.operations.walk.real.integration.test.ts, against the real gh
        fs.writeFileSync(
          path.join(fakeBinDir, 'gh'),
          `#!/bin/bash
echo "$*" >> "${fakeBinDir}/gh.calls.log"
exit 1
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'gh'), '755');
        // .mock = git push; .why = no remote exists in the temp repo; every other git call is real
        fs.writeFileSync(
          path.join(fakeBinDir, 'git'),
          `#!/bin/bash
if [[ "$1" == "push" ]]; then exit 0; fi
exec /usr/bin/git "$@"
`,
        );
        fs.chmodSync(path.join(fakeBinDir, 'git'), '755');

        const result = runPush({
          tempDir,
          pushArgs: ['--mode', 'apply'],
          env: { PATH: `${fakeBinDir}:${process.env.PATH}`, NODE_ENV: 'test' },
        });

        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'refused under NODE_ENV=test: no stub gh declared',
        );
        expect(fs.existsSync(path.join(fakeBinDir, 'gh.calls.log'))).toBe(
          false,
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });
});

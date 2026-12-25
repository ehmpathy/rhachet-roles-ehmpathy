import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { given, then, useBeforeAll, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

const SKILL_PATH = path.join(__dirname, 'declapract.upgrade.sh');

/**
 * .what = create a temp directory with git repo
 */
const createTempRepo = (options: { hasDeclapractConfig: boolean }): string => {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'declapract-upgrade-test-'),
  );

  // init git repo with initial commit (HEAD must exist)
  spawnSync('git', ['init'], { cwd: tempDir });
  configureTestGitUser({ cwd: tempDir });
  fs.writeFileSync(path.join(tempDir, '.gitkeep'), '');
  spawnSync('git', ['add', '.gitkeep'], { cwd: tempDir });
  spawnSync('git', ['commit', '-m', 'init'], { cwd: tempDir });

  // create declapract.use.yml if requested
  if (options.hasDeclapractConfig) {
    fs.writeFileSync(
      path.join(tempDir, 'declapract.use.yml'),
      'declared:\n  - package: declapract-typescript-ehmpathy\n',
    );
  }

  return tempDir;
};

/**
 * .what = run the declapract.upgrade skill with subcommand
 */
const runSkill = (options: {
  cwd: string;
  subcommand?: string;
  args?: string[];
  env?: Record<string, string>;
}): { stdout: string; stderr: string; status: number | null } => {
  const allArgs = options.subcommand
    ? [options.subcommand, ...(options.args ?? [])]
    : (options.args ?? []);

  const result = spawnSync('bash', [SKILL_PATH, ...allArgs], {
    cwd: options.cwd,
    encoding: 'utf-8',
    env: {
      ...process.env,
      SKIP_ROUTE_BIND: '1', // skip route.bind.set (no rhachet in temp dir)
      SKIP_PNPM_CHECK: '1', // skip pnpm check (CI may not have pnpm in PATH)
      ...options.env,
    },
  });

  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    status: result.status,
  };
};

describe('declapract.upgrade', () => {
  given('[case1] init: repo with declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked', () => {
      then('route directory is created with stones and guards (no .sh)', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'init' });

        // check exit code
        expect(result.status).toEqual(0);

        // check stdout contains turtle vibes
        expect(result.stdout).toContain('🐢 radical!');
        expect(result.stdout).toContain('🐚 declapract.upgrade init');
        expect(result.stdout).toContain('🥥 hang ten!');

        // snapshot stdout for aesthetic verification (redact date and branch for stability)
        const stdoutStable = result.stdout
          .replace(
            /v\d{4}_\d{2}_\d{2}\.declapract\.upgrade/g,
            'v$DATE.declapract.upgrade',
          )
          .replace(/branch (main|master)/g, 'branch $BRANCH');
        expect(stdoutStable).toMatchSnapshot();

        // check route directory exists
        const routeDirs = fs.readdirSync(path.join(tempDir, '.route'));
        expect(routeDirs.length).toBeGreaterThan(0);
        const routeDir = routeDirs.find((d) =>
          d.includes('declapract.upgrade'),
        );
        expect(routeDir).toBeDefined();

        const routePath = path.join(tempDir, '.route', routeDir!);

        // check all files exist
        const files = fs.readdirSync(routePath);

        // stones and guards should exist
        expect(files).toContain('1.upgrade.invoke.stone');
        expect(files).toContain('1.upgrade.invoke.guard');
        expect(files).toContain('2.detect.hazards.stone');
        expect(files).toContain('2.detect.hazards.guard');
        expect(files).toContain('3.1.repair.test.defects.stone');
        expect(files).toContain('3.1.repair.test.defects.guard');
        expect(files).toContain('3.2.reflect.test.defects.stone');
        expect(files).toContain('3.2.reflect.test.defects.guard');
        expect(files).toContain('3.3.repair.cicd.defects.stone');
        expect(files).toContain('3.3.repair.cicd.defects.guard');
        expect(files).toContain('3.4.reflect.cicd.defects.stone');
        expect(files).toContain('3.4.reflect.cicd.defects.guard');

        // NO .sh files should exist (key change!)
        const shFiles = files.filter((f) => f.endsWith('.sh'));
        expect(shFiles).toHaveLength(0);
      });
    });
  });

  given(
    '[case1b] init: the hazard stone and guard a new route receives',
    () => {
      const tempDir = createTempRepo({ hasDeclapractConfig: true });

      afterAll(() => {
        fs.rmSync(tempDir, { recursive: true, force: true });
      });

      when('[t0] init subcommand is invoked', () => {
        // each `then` below reads this result; init runs here, once, for all of them
        const route = useBeforeAll(async () => {
          const result = runSkill({ cwd: tempDir, subcommand: 'init' });
          expect(result.status).toEqual(0);

          const routeDir = fs
            .readdirSync(path.join(tempDir, '.route'))
            .find((d) => d.includes('declapract.upgrade'));
          expect(routeDir).toBeDefined();

          const routePath = path.join(tempDir, '.route', routeDir!);
          return {
            stone: fs.readFileSync(
              path.join(routePath, '2.detect.hazards.stone'),
              'utf-8',
            ),
            guard: fs.readFileSync(
              path.join(routePath, '2.detect.hazards.guard'),
              'utf-8',
            ),
            stoneRepair: fs.readFileSync(
              path.join(routePath, '3.3.repair.cicd.defects.stone'),
              'utf-8',
            ),
            guardRepair: fs.readFileSync(
              path.join(routePath, '3.3.repair.cicd.defects.guard'),
              'utf-8',
            ),
          };
        });

        then('stone 3.3 closes each hazard that stone 2 left awaited', () => {
          // no pr ci run exists before the first push, so the proof lands in 3.3
          expect(route.stone).toContain('stone 3.3 closes the entry');
          expect(route.stoneRepair).toContain('marked `run: awaited`');
          expect(route.stoneRepair).toContain('a green job alone is no proof');
          expect(route.guardRepair).toContain(
            'slug: has-closed-awaited-hazards',
          );
          expect(route.guardRepair).toContain('is a BLOCKER');

          // a step that ended skipped or neutral means the gate read was wrong: probe now
          expect(route.stoneRepair).toContain(
            'the step is `skipped` or `neutral`',
          );
          expect(route.stoneRepair).toContain(
            'gh run view <run id> --json jobs',
          );
          expect(route.stoneRepair).toContain('keyed by the hazard id');
          expect(route.guardRepair).toContain('keyed by hazard id');

          // the closure cites the run of the check's own workflow on the current head sha
          expect(route.stoneRepair).toContain(
            "rhx grepsafe --pattern 'run: awaited' --path <route dir>/2.detect.hazards.yield.md",
          );
          expect(route.stoneRepair).toContain(
            'gh run list --workflow <file> --commit "$(git rev-parse HEAD)" --json databaseId,headSha,workflowName,conclusion',
          );
          expect(route.stoneRepair).toContain(
            'cite no other run from an earlier push',
          );
          expect(route.stoneRepair).toContain(
            'no run of that workflow exists for',
          );

          // a run that ended without a verdict is re-run; a called job reads as caller / called
          expect(route.stoneRepair).toContain(
            'the run ended `cancelled` or `timed_out`',
          );
          expect(route.stoneRepair).toContain(
            'the run ended `startup_failure`',
          );
          expect(route.stoneRepair).toContain(
            'the run ended `action_required`',
          );
          expect(route.stoneRepair).toContain('read every entry of the step');

          // a hazard closed by a probe has its own closure line, which the guard accepts
          expect(route.stoneRepair).toContain(
            'closed: <id> · by probe · <command> → <output>',
          );
          expect(route.guardRepair).toContain(
            'closed: <id> · by probe · <command> → <output>',
          );

          // the handoff cross-checks two tokens, so a drifted token is not read as a clean close
          expect(route.stoneRepair).toContain(
            'each id on a `pr ci: runs` line must also carry `run: awaited` or a probe',
          );
          expect(route.guardRepair).toContain('an id with neither is a drift');

          // the paths exception is for a push trigger only; a pull_request reads the whole diff
          expect(route.stoneRepair).toContain(
            'under `pull_request` a `paths:` filter reads the whole pr diff',
          );
          expect(route.stoneRepair).toContain(
            'list up to 3 times over about 2 minutes before you read an absent run as none',
          );
          // a peer job has no output before the push, so it is an awaited entry, never a probe
          expect(route.stone).toContain('with `via: <peer job>`');
          expect(route.guard).toContain('never a probe');
          // closures sit apart from defects, keyed by workflow and job, and a rerun has commands
          expect(route.stoneRepair).toContain(
            'under its own `## closures` section',
          );
          expect(route.stoneRepair).toContain('gh run rerun <run id> --failed');
          // a probe never records a secret value
          expect(route.stone).toContain(
            'never a secret value: no `--with-decryption`',
          );
          // gates that silently skip a new job
          expect(route.stone).toContain('a `[skip ci]` or `[ci skip]` marker');

          // the paths exception has a command, and the unlock is tried first
          expect(route.stoneRepair).toContain(
            'git diff --name-only <run sha> HEAD',
          );
          expect(route.stoneRepair).toContain('try to unlock the creds first');
          expect(route.stone).toContain('try to unlock the creds first');
          expect(route.stoneRepair).toContain('`<caller job> / <called job>`');

          // stone 3.3 blocks itself, never the passed stone 2
          expect(route.stoneRepair).toContain(
            'rhx route.stone.set --stone 3.3.repair.cicd.defects --as blocked',
          );
          expect(route.guardRepair).toContain('apply the freshness rule of');
          expect(route.stoneRepair).toContain(
            'the freshness rule: cite the run on the head sha',
          );

          // a called workflow has no run of its own, so list the caller's file
          expect(route.stoneRepair).toContain(
            'a called `workflow_call` file has no run of its own',
          );

          // each closure is a `closed: <id>` line, so the open set is two greps
          expect(route.stoneRepair).toContain(
            'a line that starts `closed: <id>`',
          );
          expect(route.guardRepair).toContain('a `closed: <id>` line');

          // a probe that permissions refuse takes the blocked path, like absent creds
          expect(route.stoneRepair).toContain(
            'a probe that permissions refuse',
          );

          // one read of a run covers every hazard on it
          expect(route.stoneRepair).toContain(
            'one `gh run view` covers every hazard on the same run',
          );

          // stone 2 step 4 opens with its decision order
          expect(route.stone).toContain(
            'read the gates, then `runs` or `skips`, then probe or block',
          );

          // a red check closes on the run on the repair's head sha, never on a re-run of the old sha
          expect(route.stoneRepair).toContain(
            "the run of the same job on the repair's head sha is green",
          );
          expect(route.guardRepair).toContain(
            "the run of the same job on the repair's head sha is green",
          );

          // snapshot the text a driver reads, so a pr shows its diff
          expect(route.stoneRepair).toMatchSnapshot();
          expect(route.guardRepair).toMatchSnapshot();
        });

        then(
          'the hazard stone makes a cicd deferral prove pr ci runs it',
          () => {
            const stone = route.stone;

            // the four gate sites that can skip a job in pr ci
            expect(stone).toContain('the workflow `on:`');
            expect(stone).toContain('the job `if:`');
            expect(stone).toContain('each `needs:` job upstream');
            expect(stone).toContain('each `uses:` workflow the job calls');

            // the trigger filters that narrow a workflow that fires
            expect(stone).toContain('`paths:` / `paths-ignore:`');
            expect(stone).toContain('`pull_request` `branches:`');
            expect(stone).toContain('`pull_request` `types:`');
            expect(stone).toContain('`workflow_run`');

            // the probe contract
            expect(stone).toContain('read-only');
            expect(stone).toContain('verbatim');
            expect(stone).toContain('aws iam simulate-principal-policy');
            expect(stone).toContain('never record it as refuted');
            expect(stone).toContain('run: awaited');
            expect(stone).toContain('a write is not a check');

            // each step `if:` in the job, and the proof is the check's own step
            expect(stone).toContain('each step `if:` in the job');
            expect(stone).toContain('`pr ci: runs`');
            expect(stone).toContain(
              'a skipped or neutral job also shows green',
            );

            // a red check links to stone 3.3; a probe that confirms is re-run once the repair lands
            expect(stone).toContain('fix it under stone 3.3');
            expect(stone).toContain('re-run the probe once it lands');

            // no probe or no creds: the driver stops with a runnable ask, never a deploy
            expect(stone).toContain(
              'rhx route.stone.set --stone 2.detect.hazards --as blocked',
            );
            expect(stone).toContain(
              'never dispatch a deploy to a shared env unasked',
            );

            // a blocked ask reaches the human in the reply, with its fields and the entry marker
            expect(stone).toContain('in your reply to the human');
            expect(stone).toContain('the exact probe and the creds it needs');
            expect(stone).toContain('unproven: creds absent');

            // the entry fields stone 3.3 greps for
            expect(stone).toContain('stone 3.3 greps for `run: awaited`');

            // snapshot the text a driver reads, so a pr shows its diff
            expect(stone).toMatchSnapshot();
          },
        );

        then('the hazard guard asks the deferred-check self-review', () => {
          const guard = route.guard;

          // the deferred-check review sits beside the hazard-scan and hazard-validation reviews
          expect(guard).toContain('slug: has-complete-hazard-scan');
          expect(guard).toContain('slug: has-validated-hazards');
          expect(guard).toContain(
            'slug: has-proven-deferred-checks-before-merge',
          );
          expect(guard).toContain('is a BLOCKER');
          expect(guard).toContain('is a legitimate stop');

          // the guard catches an entry that names no job (the incident's own shape),
          // and a probe that writes
          expect(guard).toContain('that names no job fails');
          expect(guard).toContain(
            'a write, such as an apply or a create, is a repair',
          );

          // snapshot the review a driver answers, so a pr shows its diff
          expect(guard).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] init: repo without declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: false });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked', () => {
      then('exits with code 2 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'init' });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('not a declapract repo');
      });
    });
  });

  given('[case3] exec: repo with declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when(
      '[t0] exec subcommand is invoked (skip actual upgrade via env)',
      () => {
        then('starts upgrade flow', () => {
          // note: actual upgrade would fail in test env (no fnm, no declapract)
          // we just verify prereq checks pass and output starts
          const result = runSkill({
            cwd: tempDir,
            subcommand: 'exec',
            env: {
              SKIP_PNPM_CHECK: '1',
            },
          });

          // should see upgrade start message (will fail at fnm use)
          expect(result.stdout).toContain('upgrade time');
        });
      },
    );
  });

  given('[case4] exec: repo without declapract.use.yml', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: false });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked', () => {
      then('exits with code 2 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'exec' });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('not a declapract repo');
      });
    });
  });

  given('[case5] exec: pnpm not on PATH', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked without pnpm', () => {
      then('exits with code 2 and shows error', () => {
        // remove pnpm from PATH by set empty PATH with only essential binaries
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'exec',
          env: {
            PATH: '/usr/bin:/bin', // minimal PATH without pnpm
            SKIP_PNPM_CHECK: '', // ensure pnpm check runs for this test
          },
        });

        expect(result.status).toEqual(2);
        expect(result.stdout).toContain('pnpm not found');
      });
    });
  });

  given('[case6] init: route already exists (idempotency)', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] init subcommand is invoked twice', () => {
      then('findsert semantics - no duplicate, same route reused', () => {
        // first invocation
        const result1 = runSkill({ cwd: tempDir, subcommand: 'init' });
        expect(result1.status).toEqual(0);

        // count routes before second invocation
        const routesBefore = fs.readdirSync(path.join(tempDir, '.route'));

        // second invocation
        const result2 = runSkill({ cwd: tempDir, subcommand: 'init' });
        expect(result2.status).toEqual(0);

        // count routes after second invocation
        const routesAfter = fs.readdirSync(path.join(tempDir, '.route'));

        // same number of routes (no duplicate created)
        expect(routesAfter.length).toEqual(routesBefore.length);
      });
    });
  });

  given('[case7] exec: works standalone (no init required)', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] exec subcommand is invoked without prior init', () => {
      then('upgrade starts without route', () => {
        // verify no .route exists
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);

        // invoke exec
        const result = runSkill({
          cwd: tempDir,
          subcommand: 'exec',
          env: {
            SKIP_PNPM_CHECK: '1',
          },
        });

        // should start upgrade (will fail at fnm, but that's ok)
        expect(result.stdout).toContain('upgrade time');

        // route should still not exist (exec doesn't create route)
        expect(fs.existsSync(path.join(tempDir, '.route'))).toBe(false);
      });
    });
  });

  given('[case8] invalid subcommand', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] invalid subcommand is provided', () => {
      then('exits with code 1 and shows error', () => {
        const result = runSkill({ cwd: tempDir, subcommand: 'foo' });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain('unknown subcommand');
        expect(result.stdout).toContain('foo');
      });
    });
  });

  given('[case9] no subcommand provided', () => {
    const tempDir = createTempRepo({ hasDeclapractConfig: true });

    afterAll(() => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });

    when('[t0] no subcommand is provided', () => {
      then('exits with code 1 and shows usage', () => {
        const result = runSkill({ cwd: tempDir });

        expect(result.status).toEqual(1);
        expect(result.stdout).toContain('no subcommand specified');
        expect(result.stdout).toContain('init, exec');
      });
    });
  });
});

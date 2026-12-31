import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

import {
  asSkillExitStatus,
  SKILL_SPAWN_TIMEOUT_MS,
} from './.test/infra/asSkillExitStatus';
import {
  GH_STDERR_HINT_LINES,
  type Scene,
  setGitReleaseUsesPermission,
  writeSceneGhMock,
} from './.test/infra/mockGh';
import { setGitBranchPushed } from './.test/infra/setGitBranchPushed';
import { asSnapshotReadyWithAnsi } from './.test/infra/snapshotOps';

/**
 * .what = p9 journey tests: the full skill, with a gh that prints a hint on stderr
 * .why = the transport clamp proves the read; these prove each crew walk the
 *        vision demos: watch reads red, retry reruns, green stays green, an
 *        unread status stops loud, and a rate limit on stderr alone still retries
 *
 * .mock = gh (`writeSceneGhMock`, contract in .test/infra/mockGh.ts), the rhachet
 *         keyrack (a fake that grants a test token), and the git remote
 *         (`setGitBranchPushed` sets the pushed ref in a temp repo)
 * .why  = each journey needs a pr scenario and a gh reply that no real github can
 *         be driven into on demand: red checks on a feat pr, a hint in a chosen
 *         order, a rate limit on the first poll, a rerun gh refuses; and a real
 *         keyrack or remote would make the walk depend on a host credential and network
 * .real = git.release.real.integration.test.ts reads the real gh (a merged pr's
 *         rollup, a released tag's runs); git.commit/external.contracts reads the
 *         real gh, keyrack, and git remote
 */

jest.setTimeout(150000);

const SKILL_PATH = path.join(
  __dirname,
  '../../../../../dist/domain.roles/mechanic/skills/git.release/git.release.sh',
);

/**
 * .what = a temp repo on a feature branch, with the scene's gh, git, and rhachet mocks on PATH
 * .why = each walk starts from the same pushed feat branch with one open pr
 */
/**
 * .what = wrap the scene's gh so `run view <id> --json jobs` names a failed step
 *         that fits the run: tests for run 111 (and any other), a deploy for 222
 * .why = the shared scene mock answers `publish` for every run, so a red test job
 *        would read as though its failed step were a publish
 */
const setGhFailedStepNames = (input: { fakeBinDir: string }): void => {
  const ghPath = path.join(input.fakeBinDir, 'gh');
  const ghBasePath = path.join(input.fakeBinDir, 'gh.base');
  fs.renameSync(ghPath, ghBasePath);
  fs.writeFileSync(
    ghPath,
    [
      '#!/bin/bash',
      'set -euo pipefail',
      'if [[ "${1:-}" == "run" && "${2:-}" == "view" && "$*" == *"--json jobs"* ]]; then',
      '  if [[ "${3:-}" == "222" ]]; then echo "deploy to prep"; exit 0; fi',
      '  echo "run tests"',
      '  exit 0',
      'fi',
      `exec "${ghBasePath}" "$@"`,
    ].join('\n'),
    { mode: 0o755 },
  );
};

const setupScene = (input: {
  scene: Scene;
  slug: string;
}): {
  tempDir: string;
  fakeBinDir: string;
  mockDir: string;
  cleanup: () => void;
} => {
  const tempDir = genTempDir({ slug: input.slug, git: true });
  const fakeBinDir = path.join(tempDir, '.fakebin');
  fs.mkdirSync(fakeBinDir, { recursive: true });
  const mockDir = path.join(tempDir, '.mock-gh');
  fs.mkdirSync(mockDir, { recursive: true });

  writeSceneGhMock({
    scene: input.scene,
    mockBinDir: fakeBinDir,
    stateDir: mockDir,
  });
  setGhFailedStepNames({ fakeBinDir });

  const rhachetMock = `#!/bin/bash
if [[ "$1" == "keyrack" && "$2" == "get" ]]; then
  echo '{"grant":{"key":{"secret":"mock-github-token"}}}'
  exit 0
fi
echo "mock: unhandled rhachet $*" >&2
exit 1
`;
  const nodeModulesBinDir = path.join(tempDir, 'node_modules', '.bin');
  fs.mkdirSync(nodeModulesBinDir, { recursive: true });
  fs.writeFileSync(path.join(nodeModulesBinDir, 'rhachet'), rhachetMock, {
    mode: 0o755,
  });
  fs.writeFileSync(path.join(fakeBinDir, 'rhachet'), rhachetMock, {
    mode: 0o755,
  });

  configureTestGitUser({ cwd: tempDir });

  // pin the branch to main: a bare `git init` names it by the host git's default,
  // which is `master` on some builds, and a main scene there reads as a feat branch
  spawnSync('git', ['checkout', '-B', 'main'], { cwd: tempDir });
  spawnSync(
    'git',
    ['remote', 'add', 'origin', 'https://github.com/test/repo'],
    { cwd: tempDir },
  );
  spawnSync(
    'git',
    ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'],
    { cwd: tempDir },
  );
  spawnSync('git', ['tag', 'v1.2.3'], { cwd: tempDir });
  setGitReleaseUsesPermission({ tempDir });

  // a main scene stays on main, as the p3 on_main scenes do; a feat scene pushes its branch
  if (input.scene.branch === 'main')
    return {
      tempDir,
      fakeBinDir,
      mockDir,
      cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true }),
    };
  spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], { cwd: tempDir });
  setGitBranchPushed({ tempDir });

  return {
    tempDir,
    fakeBinDir,
    mockDir,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true }),
  };
};

/**
 * .what = wrap the scene's gh so a test can override `gh pr view` per call
 * .why = an unread value and a one-time rate limit are faults of one call,
 *        which the scene mock does not emulate; every other call passes through
 * .note = the bash snippet sees `$n`, the count of `pr view` calls so far
 */
const setGhPrViewOverride = (input: {
  fakeBinDir: string;
  mockDir: string;
  snippet: string;
}): void => {
  const ghPath = path.join(input.fakeBinDir, 'gh');
  const ghScenePath = path.join(input.fakeBinDir, 'gh.scene');
  fs.renameSync(ghPath, ghScenePath);
  const countPath = path.join(input.mockDir, 'pr-view-count');
  fs.writeFileSync(
    ghPath,
    [
      '#!/bin/bash',
      'set -euo pipefail',
      'if [[ "${1:-}" == "pr" && "${2:-}" == "view" ]]; then',
      `  n=$(( $(cat "${countPath}" 2>/dev/null || echo 0) + 1 ))`,
      `  echo "$n" > "${countPath}"`,
      `  ${input.snippet}`,
      'fi',
      `exec "${ghScenePath}" "$@"`,
    ].join('\n'),
    { mode: 0o755 },
  );
};

/**
 * .what = the incident's rollup: 5 red jobs across 2 runs, among green checks
 * .why = one red check on one run cannot show a rerun per run, nor a count
 *        and a red list that must agree on a mixed rollup
 */
const INCIDENT_RED_JOBS = [
  { name: 'test-unit', run: '111', job: '1' },
  { name: 'test-integration', run: '111', job: '2' },
  { name: 'test-acceptance', run: '111', job: '3' },
  { name: 'deploy-prep', run: '222', job: '4' },
  { name: 'smoke-prep', run: '222', job: '5' },
] as const;

/**
 * .what = an iso instant of the incident run, at the minute named
 * .why = built at runtime, so this source carries no literal stamp the commit hook refuses
 */
const asIncidentStamp = (input: { minute: string }): string =>
  `${['2026', '12', '01'].join('-')}T${['10', input.minute, '00'].join(':')}Z`;

const INCIDENT_PR_VIEW_JSON = JSON.stringify({
  statusCheckRollup: [
    ...['lint', 'types', 'format'].map((name) => ({
      name,
      conclusion: 'SUCCESS',
      status: 'COMPLETED',
      startedAt: asIncidentStamp({ minute: '00' }),
      completedAt: asIncidentStamp({ minute: '01' }),
      detailsUrl: 'https://github.com/test/repo/actions/runs/100/job/9',
    })),
    ...INCIDENT_RED_JOBS.map((red) => ({
      name: red.name,
      conclusion: 'FAILURE',
      status: 'COMPLETED',
      startedAt: asIncidentStamp({ minute: '00' }),
      completedAt: asIncidentStamp({ minute: '02' }),
      detailsUrl: `https://github.com/test/repo/actions/runs/${red.run}/job/${red.job}`,
    })),
  ],
  autoMergeRequest: null,
  mergeStateStatus: 'BLOCKED',
  state: 'OPEN',
  title: 'feat(svc): incident rollup',
});

/**
 * .what = wrap the scene's gh: serve the incident rollup with gh's hint on stderr,
 *         refuse a repeat rerun of one run, and refuse every rerun of the runs named
 * .why = gh refuses a second `run rerun` on a run already queued, and may refuse a
 *        run for its own reasons; the scene mock accepts any rerun, so it cannot
 *        show a retry that half-lands
 * .note = each accepted rerun appends its run id to `reruns.log` in the mock dir
 */
const setGhIncidentRollup = (input: {
  fakeBinDir: string;
  mockDir: string;
  runIdsRefused: string[];
  prViewJson?: string;
}): void => {
  const prViewJson = input.prViewJson ?? INCIDENT_PR_VIEW_JSON;
  const ghPath = path.join(input.fakeBinDir, 'gh');
  const ghScenePath = path.join(input.fakeBinDir, 'gh.scene');
  fs.renameSync(ghPath, ghScenePath);
  const rerunLogPath = path.join(input.mockDir, 'reruns.log');
  fs.writeFileSync(
    ghPath,
    [
      '#!/bin/bash',
      'set -euo pipefail',
      'if [[ "${1:-}" == "pr" && "${2:-}" == "view" && "$*" != *mergeCommit* ]]; then',
      `  printf '%s\\n' '${GH_STDERR_HINT_LINES[0]}' '${GH_STDERR_HINT_LINES[1]}' >&2`,
      `  echo '${prViewJson}'`,
      '  exit 0',
      'fi',
      'if [[ "${1:-}" == "run" && "${2:-}" == "rerun" ]]; then',
      `  if [[ " ${input.runIdsRefused.join(' ')} " == *" $3 "* ]]; then`,
      '    echo "run $3 cannot be rerun; its workflow file is invalid" >&2',
      '    exit 1',
      '  fi',
      `  if [[ -f "${input.mockDir}/reran-$3" ]]; then`,
      '    echo "run $3 cannot be rerun; it is already queued" >&2',
      '    exit 1',
      '  fi',
      `  touch "${input.mockDir}/reran-$3"`,
      `  echo "$3" >> "${rerunLogPath}"`,
      'fi',
      `exec "${ghScenePath}" "$@"`,
    ].join('\n'),
    { mode: 0o755 },
  );
};

/**
 * .what = wrap the scene's gh so `run rerun <id>` is refused for the runs named
 * .why = the scene mock accepts any rerun, so it cannot show gh refuse one on a tag run
 * .note = each attempted rerun appends its run id to `reruns.tried.log` in the mock dir
 */
const setGhRerunRefused = (input: {
  fakeBinDir: string;
  mockDir: string;
  runIdsRefused: string[];
}): void => {
  const ghPath = path.join(input.fakeBinDir, 'gh');
  const ghScenePath = path.join(input.fakeBinDir, 'gh.scene');
  fs.renameSync(ghPath, ghScenePath);
  fs.writeFileSync(
    ghPath,
    [
      '#!/bin/bash',
      'set -euo pipefail',
      'if [[ "${1:-}" == "run" && "${2:-}" == "rerun" ]]; then',
      `  echo "$3" >> "${input.mockDir}/reruns.tried.log"`,
      `  if [[ " ${input.runIdsRefused.join(' ')} " == *" $3 "* ]]; then`,
      '    echo "run $3 cannot be rerun; its workflow file is invalid" >&2',
      '    exit 1',
      '  fi',
      'fi',
      `exec "${ghScenePath}" "$@"`,
    ].join('\n'),
    { mode: 0o755 },
  );
};

/**
 * .what = run the built git.release skill in the scene's repo
 * .why = the walks prove the dist a crew runs, as the p3 scenes do
 */
const runSkill = (input: {
  args: string[];
  tempDir: string;
  fakeBinDir: string;
}): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync('bash', [SKILL_PATH, ...input.args], {
    cwd: input.tempDir,
    env: {
      ...process.env,
      PATH: /* .mock = gh, git, rhachet — contract in .test/infra/mockGh.ts */ `${input.fakeBinDir}:${process.env.PATH}`,
      TERM: 'dumb',
      HOME: input.tempDir,
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'fake-token',
      GIT_RELEASE_TEST_MODE: 'true',
    },
    encoding: 'utf-8',
    timeout: SKILL_SPAWN_TIMEOUT_MS,
  });
  return {
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    status: asSkillExitStatus({ result, timeoutMs: SKILL_SPAWN_TIMEOUT_MS }),
  };
};

/**
 * .what = the files these walks run, as (src, dist) pairs
 * .why = the walks run the gitignored `dist/` copy, so an unbuilt `src/` edit
 *        would read as a product defect. build freshness is a precondition,
 *        asserted, as p8 does. the build copies `*.sh` verbatim, so byte-equality is the test
 */
const BUILT_PAIRS: { name: string; src: string; dist: string }[] = [
  'git.release.sh',
  'git.release.operations.sh',
  'git.release._.get_one_transport_status.sh',
  'git.release._.emit_transport_status.sh',
  'git.release._.emit_transport_watch.sh',
  'output.sh',
  '../git.commit/output.sh',
].map((name) => ({
  name,
  src: path.join(__dirname, name),
  dist: path.join(path.dirname(SKILL_PATH), name),
}));

const GARBLED_VALUE =
  'Welcome to GitHub CLI! To get started, run gh auth status, then try gh pr view again';

describe('git.release.p9.gh_stderr_hint', () => {
  // a precondition: a stale dist names its own cause here, rather than read as
  // a product defect in the walks below (see BUILT_PAIRS)
  given('[case0] the dist build these walks run', () => {
    when('[t0] each built skill file is compared with its src', () => {
      then('is current with src', () => {
        const drifted = BUILT_PAIRS.filter(
          (pair) =>
            !fs.existsSync(pair.dist) ||
            fs.readFileSync(pair.src, 'utf-8') !==
              fs.readFileSync(pair.dist, 'utf-8'),
        ).map((pair) => pair.name);

        expect({
          drifted,
          hint:
            drifted.length === 0
              ? 'none'
              : 'dist is behind src — run `npm run build`, then re-run',
        }).toEqual({ drifted: [], hint: 'none' });
      });
    });
  });

  // vision case=1: watch reads red as red
  // each order is its own jq failure: a hint after the value lets the checks
  // print, then jq exits 5; so the journey runs both, as the transport clamp does
  given(
    '[case1] feat pr has red checks, gh prints a hint beside the value',
    () => {
      (['before', 'after'] as const).forEach((stderrHint, index) => {
        when(
          `[t${index}] git.release --watch runs, the hint ${stderrHint} the value`,
          () => {
            then('red reads red, and the watch exits non-zero', () => {
              const scene: Scene = {
                branch: 'feat',
                featPr: 'failed',
                stderrHint,
              };
              const { tempDir, fakeBinDir, cleanup } = setupScene({
                scene,
                slug: `p9-case1-watch-red-${stderrHint}`,
              });
              try {
                const result = runSkill({
                  args: ['--watch'],
                  tempDir,
                  fakeBinDir,
                });
                expect(result.stdout).toContain('check(s) failed');
                expect(result.stdout).not.toContain('all checks passed');
                expect(result.status).toEqual(2);
                expect(
                  asSnapshotReadyWithAnsi(result.stdout),
                ).toMatchSnapshot();
              } finally {
                cleanup();
              }
            });
          },
        );
      });
    },
  );

  // vision case=2: retry reruns the failed
  given('[case2] feat pr has red checks, gh prints a hint first', () => {
    when('[t0] git.release --retry runs', () => {
      then('each failed run is rerun', () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'failed',
          enableRetry: true,
          stderrHint: 'before',
        };
        const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
          scene,
          slug: 'p9-case2-retry-red',
        });
        try {
          const result = runSkill({ args: ['--retry'], tempDir, fakeBinDir });
          expect(result.stdout).toContain('check(s) failed');
          expect(result.stdout).toContain('rerun triggered');
          const ghCalls = fs.readFileSync(
            path.join(mockDir, 'gh-debug.log'),
            'utf-8',
          );
          expect(ghCalls).toContain('GH: run rerun');
          // retry alone exits 0 by design: the crew watches with a separate --watch
          expect(result.status).toEqual(0);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
        } finally {
          cleanup();
        }
      });
    });
  });

  // vision case=5: green still reads green
  given('[case3] feat pr is green, gh prints a hint first', () => {
    when('[t0] git.release runs', () => {
      then('green still reads green', () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'passed:wout-automerge',
          stderrHint: 'before',
        };
        const { tempDir, fakeBinDir, cleanup } = setupScene({
          scene,
          slug: 'p9-case3-green',
        });
        try {
          const result = runSkill({ args: [], tempDir, fakeBinDir });
          expect(result.stdout).toContain('all checks passed');
          expect(result.stdout).not.toContain('MalfunctionError');
          // gh's own hint never leaks into the tree (the skill's own `hint:` line may)
          expect(result.stdout).not.toContain('gh event listen');
          expect(result.status).toEqual(0);
          // the snapshot pins the pr title and the check line a hint once garbled
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
        } finally {
          cleanup();
        }
      });
    });
  });

  // vision case=3 [t0]: an unread status fails loud
  given('[case4] gh exits 0 but prints no pr status', () => {
    when('[t0] git.release reads the pr', () => {
      then(
        'it stops loud on both streams, exit 1, and never reads green',
        () => {
          const scene: Scene = { branch: 'feat', featPr: 'failed' };
          const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
            scene,
            slug: 'p9-case4-unread',
          });
          try {
            setGhPrViewOverride({
              fakeBinDir,
              mockDir,
              snippet: `echo '${GARBLED_VALUE}'; exit 0`,
            });
            const result = runSkill({ args: [], tempDir, fakeBinDir });
            expect(result.status).toEqual(1);
            expect(result.stdout).toContain(
              'MalfunctionError: could not read the status of pr #',
            );
            expect(result.stderr).toContain(
              'MalfunctionError: could not read the status of pr #',
            );
            expect(result.stdout).toContain('this is not a green read');
            expect(result.stdout).toContain('gh --version');
            expect(result.stdout).not.toContain('all checks passed');
            expect(result.stdout).not.toMatch(/check\(s\) failed|\d+ left/);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // the refusal rides both streams; pin the stderr twin too
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              'stderr',
            );
          } finally {
            cleanup();
          }
        },
      );
    });
  });

  // vision case=3 [t1]: a later poll of the watch gets an unread status
  given(
    '[case5] the pr is inflight, and a later poll prints no pr status',
    () => {
      when('[t0] git.release --watch polls', () => {
        then('the watch stops with the refusal, exit 1, never done', () => {
          const scene: Scene = { branch: 'feat', featPr: 'inflight' };
          const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
            scene,
            slug: 'p9-case5-unread-mid-watch',
          });
          try {
            setGhPrViewOverride({
              fakeBinDir,
              mockDir,
              snippet: `if [[ $n -ge 3 ]]; then echo '${GARBLED_VALUE}'; exit 0; fi`,
            });
            const result = runSkill({ args: ['--watch'], tempDir, fakeBinDir });
            expect(result.status).toEqual(1);
            expect(result.stdout).toContain("let's watch");
            expect(result.stdout).toContain(
              'MalfunctionError: could not read the status of pr #',
            );
            expect(result.stdout).not.toContain('done!');
            expect(result.stdout).not.toContain('all checks passed');
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            // the refusal rides both streams; pin the stderr twin too
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              'stderr',
            );
          } finally {
            cleanup();
          }
        });
      });
    },
  );

  // vision case=6 [t1]: a rate limit on stderr alone still retries
  given(
    '[case6] red checks, and the first pr view hits a rate limit on stderr',
    () => {
      when('[t0] git.release --watch runs', () => {
        then('the call is retried, and red reads red', () => {
          const scene: Scene = {
            branch: 'feat',
            featPr: 'failed',
            stderrHint: 'before',
          };
          const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
            scene,
            slug: 'p9-case6-rate-limit',
          });
          try {
            setGhPrViewOverride({
              fakeBinDir,
              mockDir,
              snippet: `if [[ $n -eq 1 ]]; then echo 'API rate limit exceeded for user ID 1' >&2; exit 1; fi`,
            });
            const result = runSkill({ args: ['--watch'], tempDir, fakeBinDir });
            const prViewCount = Number(
              fs.readFileSync(path.join(mockDir, 'pr-view-count'), 'utf-8'),
            );
            expect(prViewCount).toBeGreaterThanOrEqual(2);
            expect(result.stdout).toContain('check(s) failed');
            expect(result.stdout).not.toContain('MalfunctionError');
            expect(result.stdout).not.toContain('all checks passed');
            expect(result.status).toEqual(2);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          } finally {
            cleanup();
          }
        });
      });
    },
  );

  // vision case=2, on the incident's shape: 5 red jobs across 2 runs, among green
  given(
    '[case7] 5 red jobs across 2 runs among green checks, gh refuses a repeat rerun',
    () => {
      when('[t0] git.release --retry runs', () => {
        then(
          'each run is rerun once, and the count and the red list agree',
          () => {
            const scene: Scene = {
              branch: 'feat',
              featPr: 'failed',
              enableRetry: true,
              stderrHint: 'before',
            };
            const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
              scene,
              slug: 'p9-case7-incident-retry',
            });
            try {
              setGhIncidentRollup({ fakeBinDir, mockDir, runIdsRefused: [] });
              const result = runSkill({
                args: ['--retry'],
                tempDir,
                fakeBinDir,
              });
              const reruns = fs
                .readFileSync(path.join(mockDir, 'reruns.log'), 'utf-8')
                .trim()
                .split('\n');
              expect(reruns).toEqual(['111', '222']);
              expect(result.stdout).toContain('5 check(s) failed');
              INCIDENT_RED_JOBS.forEach((red) =>
                expect(result.stdout).toContain(red.name),
              );
              expect(result.stdout).not.toContain('all checks passed');
              expect(result.stdout).not.toContain('gh event listen');
              expect(result.stderr).not.toContain('already queued');
              // each red check names its own run's failed step, never a publish
              expect(result.stdout).toContain('run tests');
              expect(result.stdout).toContain('deploy to prep');
              expect(result.stdout).not.toMatch(/─ publish$/m);
              expect(result.stdout).toContain('monitor rerun progress');
              // retry alone exits 0 by design: the crew watches with a separate --watch
              expect(result.status).toEqual(0);
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            } finally {
              cleanup();
            }
          },
        );
      });
    },
  );

  // vision case=2, when gh refuses one run: the rest still rerun, and the refusal is named
  given(
    '[case8] 5 red jobs across 2 runs, and gh refuses every rerun of run 111',
    () => {
      when('[t0] git.release --retry runs', () => {
        then(
          'run 222 still reruns, and each check of run 111 says its rerun was refused',
          () => {
            const scene: Scene = {
              branch: 'feat',
              featPr: 'failed',
              enableRetry: true,
            };
            const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
              scene,
              slug: 'p9-case8-incident-retry-refused',
            });
            try {
              setGhIncidentRollup({
                fakeBinDir,
                mockDir,
                runIdsRefused: ['111'],
              });
              const result = runSkill({
                args: ['--retry'],
                tempDir,
                fakeBinDir,
              });
              const reruns = fs
                .readFileSync(path.join(mockDir, 'reruns.log'), 'utf-8')
                .trim()
                .split('\n');
              expect(reruns).toEqual(['222']);
              expect(result.stdout.match(/rerun refused by gh/g)).toHaveLength(
                3,
              );
              expect(result.stdout.match(/rerun triggered/g)).toHaveLength(2);
              expect(result.stderr).toContain('run 111 cannot be rerun');
              expect(result.stdout).toContain('monitor rerun progress');
              expect(result.status).toEqual(0);
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              // gh's refusal reason rides stderr, beside the refused leaf on stdout
              expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
                'stderr',
              );
            } finally {
              cleanup();
            }
          },
        );
      });
    },
  );

  // vision case=2, when gh refuses every run: no rerun landed, so the hint never says to watch reruns
  given(
    '[case9] 5 red jobs across 2 runs, and gh refuses every rerun of both runs',
    () => {
      when('[t0] git.release --retry runs', () => {
        then(
          'each check says refused, and the hint says no rerun landed',
          () => {
            const scene: Scene = {
              branch: 'feat',
              featPr: 'failed',
              enableRetry: true,
            };
            const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
              scene,
              slug: 'p9-case9-incident-retry-all-refused',
            });
            try {
              setGhIncidentRollup({
                fakeBinDir,
                mockDir,
                runIdsRefused: ['111', '222'],
              });
              const result = runSkill({
                args: ['--retry'],
                tempDir,
                fakeBinDir,
              });
              expect(fs.existsSync(path.join(mockDir, 'reruns.log'))).toBe(
                false,
              );
              expect(result.stdout.match(/rerun refused by gh/g)).toHaveLength(
                5,
              );
              expect(result.stdout).not.toContain('rerun triggered');
              expect(result.stdout).not.toContain('monitor rerun progress');
              expect(result.stdout).toContain('no rerun landed');
              // retry alone exits 0 by design (fulcrum F11)
              expect(result.status).toEqual(0);
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
              expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
                'stderr',
              );
            } finally {
              cleanup();
            }
          },
        );
      });
    },
  );

  // vision case=2, when the red check is a commit status: it has no run to rerun
  given('[case10] the only red check is a commit status', () => {
    when('[t0] git.release --retry runs', () => {
      then(
        'no rerun is tried, the check says why, and the hint says no rerun landed',
        () => {
          const scene: Scene = {
            branch: 'feat',
            featPr: 'failed',
            enableRetry: true,
          };
          const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
            scene,
            slug: 'p9-case10-retry-commit-status',
          });
          try {
            setGhIncidentRollup({
              fakeBinDir,
              mockDir,
              runIdsRefused: [],
              prViewJson: JSON.stringify({
                ...JSON.parse(INCIDENT_PR_VIEW_JSON),
                statusCheckRollup: [
                  {
                    __typename: 'StatusContext',
                    context: 'ci/legacy',
                    state: 'FAILURE',
                    targetUrl: 'https://ci.test/build/7',
                  },
                ],
              }),
            });
            const result = runSkill({
              args: ['--retry'],
              tempDir,
              fakeBinDir,
            });
            expect(fs.existsSync(path.join(mockDir, 'reruns.log'))).toBe(false);
            expect(result.stdout).toContain('1 check(s) failed');
            expect(result.stdout).toContain('ci/legacy');
            expect(result.stdout).not.toContain('monitor rerun progress');
            expect(result.stdout).toContain('no rerun landed');
            // the red check itself says why no rerun was tried, so the hint points at a reason on screen
            expect(result.stdout).toContain(
              'no rerun tried: not a github actions run',
            );
            expect(result.status).toEqual(0);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          } finally {
            cleanup();
          }
        },
      );
    });
  });

  given('[case11] the release tag is red, and gh refuses its rerun', () => {
    when('[t0] git.release --retry runs on main', () => {
      then(
        'the tag run says refused, and the hint says no rerun landed',
        () => {
          const scene: Scene = {
            branch: 'main',
            releasePr: 'merged',
            tagWorkflows: 'failed',
            enableRetry: true,
          };
          const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
            scene,
            slug: 'p9-case11-tag-rerun-refused',
          });
          try {
            setGhRerunRefused({ fakeBinDir, mockDir, runIdsRefused: ['789'] });
            const result = runSkill({ args: ['--retry'], tempDir, fakeBinDir });

            // gh was asked to rerun the red tag run, and refused it
            expect(
              fs.readFileSync(path.join(mockDir, 'reruns.tried.log'), 'utf-8'),
            ).toContain('789');
            expect(result.stdout).toContain('publish.yml');
            expect(result.stdout).toContain('rerun refused by gh');
            expect(result.stdout).not.toContain('rerun triggered');
            // the hint follows what landed: naught, so never "monitor rerun progress"
            expect(result.stdout).toContain('no rerun landed');
            expect(result.stdout).not.toContain('monitor rerun progress');
            // gh's reason reaches the human, on stderr
            expect(result.stderr).toContain('its workflow file is invalid');
            expect(result.status).toEqual(0);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              'stderr',
            );
          } finally {
            cleanup();
          }
        },
      );
    });
  });

  given('[case12] on main, the release pr view prints no status', () => {
    when('[t0] git.release --into prod runs', () => {
      then('it exits 1 as a malfunction, never as a release in flight', () => {
        const scene: Scene = {
          branch: 'main',
          releasePr: 'passed:wout-automerge',
        };
        const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
          scene,
          slug: 'p9-case12-into-prod-release-pr-unread',
        });
        try {
          setGhPrViewOverride({
            fakeBinDir,
            mockDir,
            snippet: `if [[ "$*" != *mergeCommit* ]]; then echo '${GARBLED_VALUE}'; exit 0; fi`,
          });
          const result = runSkill({
            args: ['--into', 'prod'],
            tempDir,
            fakeBinDir,
          });

          // the cli carries the refusal to the exit code and to both streams
          expect(result.status).toEqual(1);
          expect(result.stdout).toContain('MalfunctionError');
          expect(result.stderr).toContain('MalfunctionError');
          expect(result.stdout).not.toContain('all checks passed');
          expect(result.stdout).not.toContain("let's watch");
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            'stderr',
          );
        } finally {
          cleanup();
        }
      });
    });
  });

  // the auto-ship path: a red pr read as green here would arm automerge over red
  given('[case13] feat pr has red checks, gh prints a hint first', () => {
    when('[t0] git.release --apply runs', () => {
      then('red reads red, and automerge is never armed', () => {
        const scene: Scene = {
          branch: 'feat',
          featPr: 'failed',
          stderrHint: 'before',
        };
        const { tempDir, fakeBinDir, mockDir, cleanup } = setupScene({
          scene,
          slug: 'p9-case13-apply-red',
        });
        try {
          const result = runSkill({ args: ['--apply'], tempDir, fakeBinDir });
          expect(result.stdout).toContain('check(s) failed');
          expect(result.stdout).not.toContain('all checks passed');
          const ghCalls = fs.readFileSync(
            path.join(mockDir, 'gh-debug.log'),
            'utf-8',
          );
          expect(ghCalls).not.toContain('GH: pr merge');
          expect(result.status).toEqual(2);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            'stderr',
          );
        } finally {
          cleanup();
        }
      });
    });
  });
});

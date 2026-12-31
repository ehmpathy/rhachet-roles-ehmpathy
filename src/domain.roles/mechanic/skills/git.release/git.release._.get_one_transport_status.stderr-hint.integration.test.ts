import * as fs from 'fs';
import * as path from 'path';
import { given, then, when } from 'test-fns';

import { genGhMockExecutable, type PrState } from './.test/infra/mockGh';
import { runOperation, setupTestEnv } from './.test/infra/setupTestEnv';
import { asSnapshotReadyWithAnsi } from './.test/infra/snapshotOps';

/**
 * .what = clamp: a gh hint on stderr never turns a red pr green
 * .why = gh builds that print a hint beside the value garbled the merged
 *        capture; jq parsed naught, counted zero checks, and read `passed`.
 *        each order of hint and value is clamped, since jq fails differently on each
 *
 * .mock = gh, as `genGhMockExecutable` (contract in .test/infra/mockGh.ts) and, per
 *         case, a short fake `gh` that prints one exact stdout and stderr
 * .why  = each case needs a gh reply no real github can be driven into on demand:
 *         a hint beside the value in a chosen order, a garbled or whitespace value,
 *         a non-object rollup entry, a 502 on one query alone, a tag with no target
 * .real = git.release.real.integration.test.ts reads the real gh: get_pr_status on
 *         a merged pr, get_tag_runs on a released tag, value on stdout alone; and
 *         git.commit/external.contracts case1 shows the real gh keeps its words on
 *         stderr with stdout empty
 */

jest.setTimeout(150000);

describe('get_one_transport_status, with a gh hint on stderr', () => {
  const CASES: Array<{
    scene: PrState;
    stderrHint: 'before' | 'after';
    expectCheck: string;
  }> = [
    { scene: 'failed', stderrHint: 'before', expectCheck: 'failed' },
    { scene: 'failed', stderrHint: 'after', expectCheck: 'failed' },
    { scene: 'inflight', stderrHint: 'before', expectCheck: 'inflight' },
    { scene: 'inflight', stderrHint: 'after', expectCheck: 'inflight' },
    {
      scene: 'passed:wout-automerge',
      stderrHint: 'before',
      expectCheck: 'passed',
    },
    {
      scene: 'passed:wout-automerge',
      stderrHint: 'after',
      expectCheck: 'passed',
    },
  ];

  CASES.forEach(({ scene, stderrHint, expectCheck }, index) => {
    given(
      `[case${index + 1}] pr ${scene}, gh hint ${stderrHint} the value`,
      () => {
        when('[t0] get_one_transport_status is called', () => {
          then(`returns check=${expectCheck}`, () => {
            const env = setupTestEnv();
            genGhMockExecutable({
              mockBinDir: env.mockBinDir,
              stateDir: env.stateDir,
              options: {
                priorReleaseTitle: 'chore(release): v1.2.0',
                featPr: scene,
                stderrHint,
              },
            });

            const result = runOperation(env, {
              operation: 'get_one_transport_status',
              functionName: 'get_one_transport_status',
              args: ['pr', '42', ''],
            });

            expect(result.stdout).toContain(`check=${expectCheck}`);
            expect(result.stdout).not.toContain('gh event listen');
            expect(result.status).toBe(0);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              `stderr`,
            );

            env.cleanup();
          });
        });
      },
    );
  });

  given('[case7] gh exits 0 but its value is not a pr status', () => {
    when('[t0] get_one_transport_status is called', () => {
      then(
        'fails loud as a MalfunctionError, exit 1, never check=passed',
        () => {
          const env = setupTestEnv();
          genGhMockExecutable({
            mockBinDir: env.mockBinDir,
            stateDir: env.stateDir,
            options: {
              priorReleaseTitle: 'chore(release): v1.2.0',
              featPr: 'failed',
            },
          });

          // .why = overwrite pr view with a value that parses as no pr status
          const ghPath = path.join(env.mockBinDir, 'gh');
          fs.writeFileSync(
            ghPath,
            [
              '#!/bin/bash',
              'if [[ "$1" == "pr" && "$2" == "view" ]]; then',
              '  echo "a pr status went here, once"',
              '  exit 0',
              'fi',
              'echo "mock gh: unknown command: $*" >&2',
              'exit 1',
            ].join('\n'),
          );
          fs.chmodSync(ghPath, '755');

          const result = runOperation(env, {
            operation: 'get_one_transport_status',
            functionName: 'get_one_transport_status',
            args: ['pr', '42', ''],
          });

          expect(result.stdout).not.toContain('check=passed');
          expect(result.stdout).toContain('MalfunctionError');
          expect(result.stderr).toContain('MalfunctionError');
          expect(result.stdout).toContain('gh --version');
          expect(result.status).toBe(1);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );

          env.cleanup();
        },
      );
    });
  });

  // .why = a bare `jq -e` on input with no json value runs no filter and exits 0;
  //        the guard must decide these cases itself, never pass them as a status
  const UNREAD_VALUES: Array<{ label: string; printf: string }> = [
    { label: 'whitespace only', printf: `printf '   \\n'` },
    {
      label: 'a pr status and then a second json value',
      printf: `printf '%s\\n%s\\n' '{"statusCheckRollup":[],"state":"OPEN","title":"t"}' '{"statusCheckRollup":[]}'`,
    },
  ];
  UNREAD_VALUES.forEach(({ label, printf }, index) => {
    given(`[case${index + 8}] gh exits 0 with ${label}`, () => {
      when('[t0] get_one_transport_status is called', () => {
        then(
          'fails loud as a MalfunctionError, exit 1, never check=passed',
          () => {
            const env = setupTestEnv();
            genGhMockExecutable({
              mockBinDir: env.mockBinDir,
              stateDir: env.stateDir,
              options: { priorReleaseTitle: 'chore(release): v1.2.0' },
            });

            // .why = overwrite pr view with a value that has no single pr status
            const ghPath = path.join(env.mockBinDir, 'gh');
            fs.writeFileSync(
              ghPath,
              [
                '#!/bin/bash',
                'if [[ "$1" == "pr" && "$2" == "view" ]]; then',
                `  ${printf}`,
                '  exit 0',
                'fi',
                'exit 1',
              ].join('\n'),
            );
            fs.chmodSync(ghPath, '755');

            const result = runOperation(env, {
              operation: 'get_one_transport_status',
              functionName: 'get_one_transport_status',
              args: ['pr', '42', ''],
            });

            expect(result.stdout).not.toContain('check=passed');
            expect(result.stdout).toContain('MalfunctionError');
            expect(result.status).toBe(1);
            // a whitespace value is named, never left as an invisible line tail
            expect(result.stdout).not.toMatch(/gh printed:\s*$/m);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              `stderr`,
            );

            env.cleanup();
          },
        );
      });
    });
  });

  // .why = a gh fault that is not transient gets no retry, and command
  //        substitution drops `set -e`, so the empty value once read as zero
  //        checks: an outage reported green
  given('[case10] gh pr view fails with a fault that is not transient', () => {
    when('[t0] get_one_transport_status is called', () => {
      then(
        'fails loud with gh exit and gh own stderr, exit 1, never check=passed',
        () => {
          const env = setupTestEnv();
          genGhMockExecutable({
            mockBinDir: env.mockBinDir,
            stateDir: env.stateDir,
            options: { priorReleaseTitle: 'chore(release): v1.2.0' },
          });

          // .why = overwrite pr view with a non-transient gh fault
          const ghPath = path.join(env.mockBinDir, 'gh');
          fs.writeFileSync(
            ghPath,
            [
              '#!/bin/bash',
              'if [[ "$1" == "pr" && "$2" == "view" ]]; then',
              '  echo "HTTP 502: Bad Gateway (https://api.github.com/graphql)" >&2',
              '  exit 1',
              'fi',
              'exit 1',
            ].join('\n'),
          );
          fs.chmodSync(ghPath, '755');

          const result = runOperation(env, {
            operation: 'get_one_transport_status',
            functionName: 'get_one_transport_status',
            args: ['pr', '42', ''],
          });

          expect(result.stdout).not.toContain('check=passed');
          expect(result.stdout).toContain(
            'MalfunctionError: could not read the status of pr #42',
          );
          expect(result.stdout).toContain('gh exit: 1');
          // an empty stdout is named as empty, never as a value gh printed
          expect(result.stdout).toContain('└─ gh stdout: empty\n');
          expect(result.stdout).toContain("└─ gh's reason is on stderr");
          expect(result.stdout).not.toContain('gh printed:');
          expect(result.stderr).toContain('HTTP 502: Bad Gateway');
          expect(result.status).toBe(1);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );

          env.cleanup();
        },
      );
    });
  });

  // .why = the tag transport reads zero runs as a clean tag, so an unread
  //        run list once read as `check=unfound`, which renders all checks passed
  const TAG_UNREAD: Array<{ label: string; body: string[] }> = [
    {
      label: 'gh run list fails with a fault that is not transient',
      body: [
        '  echo "HTTP 502: Bad Gateway (https://api.github.com/graphql)" >&2',
        '  exit 1',
      ],
    },
    {
      label: 'gh run list exits 0 but its value is not a list of runs',
      body: ['  echo "a run list went here, once"', '  exit 0'],
    },
  ];
  TAG_UNREAD.forEach(({ label, body }, index) => {
    given(`[case${index + 11}] tag transport, ${label}`, () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then(
          'fails loud as a MalfunctionError, exit 1, never check=unfound or check=passed',
          () => {
            const env = setupTestEnv();
            genGhMockExecutable({
              mockBinDir: env.mockBinDir,
              stateDir: env.stateDir,
              options: { priorReleaseTitle: 'chore(release): v1.2.0' },
            });

            // .why = overwrite run list with an unread value
            const ghPath = path.join(env.mockBinDir, 'gh');
            fs.writeFileSync(
              ghPath,
              [
                '#!/bin/bash',
                'if [[ "$1" == "run" && "$2" == "list" ]]; then',
                ...body,
                'fi',
                'exit 1',
              ].join('\n'),
            );
            fs.chmodSync(ghPath, '755');

            const result = runOperation(env, {
              operation: 'get_one_transport_status',
              functionName: 'get_one_transport_status',
              args: ['tag', 'v1.2.3', ''],
            });

            expect(result.stdout).not.toContain('check=unfound');
            expect(result.stdout).not.toContain('check=passed');
            expect(result.stdout).toContain(
              'MalfunctionError: could not read the status of tag v1.2.3',
            );
            expect(result.stdout).toContain('gh run list --branch v1.2.3');
            expect(result.stderr).toContain('MalfunctionError');
            expect(result.status).toBe(1);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              `stderr`,
            );

            env.cleanup();
          },
        );
      });
    });
  });

  // .why = an unread release pr list once read as 'no release pr', which steers
  //        the skill onto the tag path and names the wrong release
  given('[case13] gh pr list fails while the release pr is looked up', () => {
    // .why = the open query faults first; the merged fallback faults only after
    //        an open query that found none, so each guard gets its own case
    const faults = [
      {
        query: 'open',
        listBody: [
          '  echo "HTTP 502: Bad Gateway (https://api.github.com/graphql)" >&2',
          '  exit 1',
        ],
      },
      {
        query: 'merged',
        listBody: [
          '  if [[ "$*" != *"--state merged"* ]]; then exit 0; fi',
          '  echo "HTTP 502: Bad Gateway (https://api.github.com/graphql)" >&2',
          '  exit 1',
        ],
      },
    ] as const;

    faults.forEach((fault, index) => {
      when(
        `[t${index}] get_release_pr is called and the ${fault.query} query faults`,
        () => {
          then(
            'it exits 1 with the cause, never an empty value read as none',
            () => {
              const env = setupTestEnv();
              genGhMockExecutable({
                mockBinDir: env.mockBinDir,
                stateDir: env.stateDir,
                options: { priorReleaseTitle: 'chore(release): v1.2.0' },
              });

              // .why = overwrite pr list with a non-transient gh fault
              const ghPath = path.join(env.mockBinDir, 'gh');
              fs.writeFileSync(
                ghPath,
                [
                  '#!/bin/bash',
                  'if [[ "$1" == "pr" && "$2" == "list" ]]; then',
                  ...fault.listBody,
                  'fi',
                  'exit 1',
                ].join('\n'),
              );
              fs.chmodSync(ghPath, '755');

              const result = runOperation(env, {
                operation: 'get_one_transport_status',
                functionName: 'get_release_pr',
                args: [],
              });

              expect(result.status).toBe(1);
              expect(result.stderr).toContain('HTTP 502: Bad Gateway');
              // the refusal rides both streams: stdout is the value the
              // caller echoes, so a stdout-only reader still sees why
              [result.stdout, result.stderr].forEach((stream) => {
                expect(stream).toContain(
                  `💥 MalfunctionError: could not query github for ${fault.query} release prs`,
                );
                expect(stream).toContain("this is not 'no release pr found'");
              });
              expect(result.stdout).not.toMatch(/^\d+$/m);
              expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot(
                'stdout',
              );
              expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot();

              env.cleanup();
            },
          );
        },
      );
    });
  });

  /**
   * .what = fake gh whose `pr view` or `run list` prints the given json value
   * .why = the verdict cases each need one exact rollup or run list
   */
  const runWithGhValue = (input: {
    command: 'pr view' | 'run list';
    value: unknown;
    args: string[];
    operation?: 'get_one_transport_status' | 'emit_transport_watch';
  }) => {
    const operation = input.operation ?? 'get_one_transport_status';
    const env = setupTestEnv();
    genGhMockExecutable({
      mockBinDir: env.mockBinDir,
      stateDir: env.stateDir,
      options: { priorReleaseTitle: 'chore(release): v1.2.0' },
    });
    const [verb, noun] = input.command.split(' ');
    const ghPath = path.join(env.mockBinDir, 'gh');
    fs.writeFileSync(
      ghPath,
      [
        '#!/bin/bash',
        `if [[ "$1" == "${verb}" && "$2" == "${noun}" ]]; then`,
        `  printf '%s\\n' '${JSON.stringify(input.value)}'`,
        '  exit 0',
        'fi',
        'exit 1',
      ].join('\n'),
    );
    fs.chmodSync(ghPath, '755');
    const result = runOperation(env, {
      operation,
      functionName: operation,
      args: input.args,
    });
    env.cleanup();
    return result;
  };

  /**
   * .what = call one sourced function on a json value, read from a file
   * .why = the value carries quotes, which the wrapper's arg quotes cannot
   */
  const runFunctionOnValue = (input: {
    functionName: string;
    value: string;
  }) => {
    const env = setupTestEnv();
    const valuePath = path.join(env.stateDir, 'value.json');
    fs.writeFileSync(valuePath, input.value);
    const result = runOperation(env, {
      operation: 'get_one_transport_status',
      functionName: `${input.functionName} "$(cat '${valuePath}')"`,
      args: [],
    });
    env.cleanup();
    return result;
  };

  // .why = the green set is closed: a check conclusion outside SUCCESS, NEUTRAL,
  //        SKIPPED once counted as naught, so a rollup of only such checks read green
  const asPrStatus = (checks: Array<Record<string, string>>) => ({
    statusCheckRollup: checks.map((check, index) => ({
      name: `check-${index + 1}`,
      detailsUrl: `https://github.com/test/repo/actions/runs/${100 + index}/job/1`,
      ...check,
    })),
    state: 'OPEN',
    title: 'feat: reef',
    autoMergeRequest: null,
    mergeStateStatus: 'CLEAN',
  });
  const VERDICTS: Array<{
    label: string;
    checks: Array<Record<string, string>>;
    expectCheck: string;
  }> = [
    {
      label: 'one STARTUP_FAILURE check',
      checks: [{ status: 'COMPLETED', conclusion: 'STARTUP_FAILURE' }],
      expectCheck: 'failed',
    },
    {
      label: 'one ACTION_REQUIRED check',
      checks: [{ status: 'COMPLETED', conclusion: 'ACTION_REQUIRED' }],
      expectCheck: 'failed',
    },
    {
      label: 'a SUCCESS check beside a STALE check',
      checks: [
        { status: 'COMPLETED', conclusion: 'SUCCESS' },
        { status: 'COMPLETED', conclusion: 'STALE' },
      ],
      expectCheck: 'failed',
    },
    {
      label: 'a completed check with no conclusion',
      checks: [{ status: 'COMPLETED' }],
      expectCheck: 'failed',
    },
    {
      label: 'SUCCESS beside NEUTRAL and SKIPPED (control)',
      checks: [
        { status: 'COMPLETED', conclusion: 'SUCCESS' },
        { status: 'COMPLETED', conclusion: 'NEUTRAL' },
        { status: 'COMPLETED', conclusion: 'SKIPPED' },
      ],
      expectCheck: 'passed',
    },
  ];
  VERDICTS.forEach(({ label, checks, expectCheck }, index) => {
    given(`[case${index + 14}] pr with ${label}`, () => {
      when('[t0] get_one_transport_status is called', () => {
        then(`returns check=${expectCheck}`, () => {
          const result = runWithGhValue({
            command: 'pr view',
            value: asPrStatus(checks),
            args: ['pr', '42', ''],
          });

          expect(result.status).toBe(0);
          expect(result.stdout).toContain(`check=${expectCheck}`);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
    });
  });

  // .why = every reader reads `.statusCheckRollup[]?`, which yields naught on
  //        null; a null rollup must refuse at the gate, never count as zero checks
  given('[case19] gh exits 0 with a pr status whose rollup is null', () => {
    when('[t0] get_one_transport_status is called', () => {
      then(
        'fails loud as a MalfunctionError, exit 1, never check=passed',
        () => {
          const result = runWithGhValue({
            command: 'pr view',
            value: { ...asPrStatus([]), statusCheckRollup: null },
            args: ['pr', '42', ''],
          });

          expect(result.stdout).not.toContain('check=passed');
          expect(result.stdout).toContain(
            'MalfunctionError: could not read the status of pr #42',
          );
          expect(result.status).toBe(1);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        },
      );
    });
  });

  // .why = the tag twin: a publish run that ended in a conclusion beyond
  //        failure and cancelled once read green beside any successful run
  const TAG_VERDICTS: Array<{
    label: string;
    runs: Array<Record<string, string>>;
    expectCheck: string;
  }> = [
    {
      label: 'publish timed_out beside a successful test run',
      runs: [
        { name: 'publish', status: 'completed', conclusion: 'timed_out' },
        { name: 'test', status: 'completed', conclusion: 'success' },
      ],
      expectCheck: 'failed',
    },
    {
      label: 'publish startup_failure alone',
      runs: [
        { name: 'publish', status: 'completed', conclusion: 'startup_failure' },
      ],
      expectCheck: 'failed',
    },
    {
      label: 'publish success (control)',
      runs: [{ name: 'publish', status: 'completed', conclusion: 'success' }],
      expectCheck: 'passed',
    },
  ];
  TAG_VERDICTS.forEach(({ label, runs, expectCheck }, index) => {
    given(`[case${index + 20}] tag with ${label}`, () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then(`returns check=${expectCheck}`, () => {
          const result = runWithGhValue({
            command: 'run list',
            value: runs,
            args: ['tag', 'v1.2.3', ''],
          });

          expect(result.status).toBe(0);
          expect(result.stdout).toContain(`check=${expectCheck}`);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
    });
  });

  // .why = a commit status (StatusContext) carries gh's `state` field, never a
  //        conclusion or status, so it once read as progress forever and wedged
  //        the watch; a red one never reached the red list
  const asCommitStatus = (verdictOfCommit: string) => ({
    __typename: 'StatusContext',
    context: `ci/legacy-${verdictOfCommit.toLowerCase()}`,
    state: verdictOfCommit,
    targetUrl: 'https://ci.test/build/7',
  });
  const COMMIT_STATUS_VERDICTS: Array<{
    label: string;
    verdictOfCommit: string;
    expectCheck: string;
  }> = [
    {
      label: 'a FAILURE commit status',
      verdictOfCommit: 'FAILURE',
      expectCheck: 'failed',
    },
    {
      label: 'a PENDING commit status (control)',
      verdictOfCommit: 'PENDING',
      expectCheck: 'inflight',
    },
    {
      label: 'a SUCCESS commit status',
      verdictOfCommit: 'SUCCESS',
      expectCheck: 'passed',
    },
  ];
  COMMIT_STATUS_VERDICTS.forEach(
    ({ label, verdictOfCommit, expectCheck }, index) => {
      given(`[case${index + 23}] pr with ${label}`, () => {
        when('[t0] get_one_transport_status is called', () => {
          then(`returns check=${expectCheck}`, () => {
            const result = runWithGhValue({
              command: 'pr view',
              value: {
                ...asPrStatus([]),
                statusCheckRollup: [asCommitStatus(verdictOfCommit)],
              },
              args: ['pr', '42', ''],
            });

            expect(result.status).toBe(0);
            expect(result.stdout).toContain(`check=${expectCheck}`);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              `stderr`,
            );
          });
        });
      });
    },
  );

  // .why = the target's name and verdict once came from two picks; an inflight
  //        publish run (conclusion "") was named by its deploy peer
  given(
    '[case26] tag with an inflight publish run beside a finished deploy run',
    () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then('names publish.yml, the run it judges, and reads inflight', () => {
          const result = runWithGhValue({
            command: 'run list',
            value: [
              { name: 'publish', status: 'in_progress', conclusion: '' },
              { name: 'deploy', status: 'completed', conclusion: 'success' },
            ],
            args: ['tag', 'v1.2.3', ''],
          });

          expect(result.status).toBe(0);
          expect(result.stdout).toContain('target=publish.yml');
          expect(result.stdout).toContain('check=inflight');
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
    },
  );

  // .why = the tag counts once read `conclusion == "success"` by hand, so runs
  //        that all settled neutral or skipped read as no runs at all
  given('[case27] tag whose runs all settle neutral or skipped', () => {
    when('[t0] get_one_transport_status is called for the tag', () => {
      then('reads check=passed, never check=unfound', () => {
        const result = runWithGhValue({
          command: 'run list',
          value: [
            { name: 'test', status: 'completed', conclusion: 'skipped' },
            { name: 'lint', status: 'completed', conclusion: 'neutral' },
          ],
          args: ['tag', 'v1.2.3', ''],
        });

        expect(result.status).toBe(0);
        expect(result.stdout).toContain('check=passed');
        expect(result.stdout).not.toContain('check=unfound');
        expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
        expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
          `stderr`,
        );
      });
    });
  });

  // .why = a rollup element that is no object made check_verdict error, which
  //        emptied every count, and an empty count read as zero, so green
  given('[case28] gh exits 0 with a rollup whose element is no object', () => {
    when('[t0] get_one_transport_status is called', () => {
      then(
        'fails loud as a MalfunctionError, exit 1, never check=passed',
        () => {
          const result = runWithGhValue({
            command: 'pr view',
            value: {
              ...asPrStatus([{ status: 'COMPLETED', conclusion: 'FAILURE' }]),
              statusCheckRollup: ['FAILURE'],
            },
            args: ['pr', '42', ''],
          });

          expect(result.stdout).not.toContain('check=passed');
          expect(result.stdout).toContain(
            'MalfunctionError: could not read the status of pr #42',
          );
          expect(result.status).toBe(1);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        },
      );
    });
  });

  // .why = pins fulcrum F9: a pr with no checks configured reads passed, as it
  //        did before this route; a change to it is a commander call
  given('[case29] gh exits 0 with a pr status whose rollup is empty', () => {
    when('[t0] get_one_transport_status is called', () => {
      then('returns check=passed, with zero checks counted', () => {
        const result = runWithGhValue({
          command: 'pr view',
          value: asPrStatus([]),
          args: ['pr', '42', ''],
        });

        expect(result.status).toBe(0);
        expect(result.stdout).toContain('check=passed');
        expect(result.stdout).toContain('passed=0');
        expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
        expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
          `stderr`,
        );
      });
    });
  });

  // .why = the status and the watch once judged a tag by two ladders; with no
  //        publish or deploy run, the status read red while the watch polled on
  // each run carries a url, as every real `gh run list` reply does
  const RUNS_RED_WITHOUT_TARGET = [
    {
      name: 'test',
      status: 'completed',
      conclusion: 'failure',
      url: 'https://github.com/test/repo/actions/runs/101',
    },
    {
      name: 'lint',
      status: 'completed',
      conclusion: 'cancelled',
      url: 'https://github.com/test/repo/actions/runs/102',
    },
  ];
  given(
    '[case30] tag with no publish or deploy run, whose runs are all red',
    () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then('returns check=failed', () => {
          const result = runWithGhValue({
            command: 'run list',
            value: RUNS_RED_WITHOUT_TARGET,
            args: ['tag', 'v1.2.3', ''],
          });

          expect(result.status).toBe(0);
          expect(result.stdout).toContain('check=failed');
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
      when('[t1] emit_transport_watch is called for the tag', () => {
        then('the watch reads red on its first poll and exits 2', () => {
          const result = runWithGhValue({
            command: 'run list',
            value: RUNS_RED_WITHOUT_TARGET,
            args: ['tag', 'v1.2.3', ''],
            operation: 'emit_transport_watch',
          });

          expect(result.stdout).not.toContain('done!');
          expect(result.stdout).not.toContain('💤');
          expect(result.status).toBe(2);
          // each red run links to itself, never to a literal null
          expect(result.stdout).toContain('actions/runs/101');
          expect(result.stdout).not.toMatch(/─ null$/m);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
    },
  );

  // .why = a run that is no object made the run verdict error, which emptied
  //        every tag count; the gate must refuse it before any count is read
  given(
    '[case31] gh exits 0 with a run list whose element is no object',
    () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then(
          'fails loud as a MalfunctionError, exit 1, never check=passed',
          () => {
            const result = runWithGhValue({
              command: 'run list',
              value: [
                { name: 'publish', status: 'completed', conclusion: 'success' },
                'failure',
              ],
              args: ['tag', 'v1.2.3', ''],
            });

            expect(result.stdout).not.toContain('check=passed');
            expect(result.stdout).toContain(
              'MalfunctionError: could not read the status of tag v1.2.3',
            );
            expect(result.status).toBe(1);
            expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
            expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
              `stderr`,
            );
          },
        );
      });
    },
  );

  // .why = parse_check_counts once printed empty counts on a jq fault, and an
  //        empty count read as zero, so green; it must fail loud on its own
  given(
    '[case32] parse_check_counts is handed a rollup it cannot count',
    () => {
      when('[t0] parse_check_counts is called directly', () => {
        then('fails loud on both streams, returns 1, prints no counts', () => {
          const result = runFunctionOnValue({
            functionName: 'parse_check_counts',
            value: JSON.stringify({ statusCheckRollup: ['FAILURE'] }),
          });

          expect(result.stdout).not.toContain('passed:');
          [result.stdout, result.stderr].forEach((stream) => {
            expect(stream).toContain(
              'MalfunctionError: could not count the checks of this pr',
            );
            expect(stream).toContain('this is not a green read');
          });
          expect(result.status).toBe(1);
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
      when('[t1] parse_check_counts is handed a red rollup (control)', () => {
        then('counts it', () => {
          const result = runFunctionOnValue({
            functionName: 'parse_check_counts',
            value: JSON.stringify(
              asPrStatus([{ status: 'COMPLETED', conclusion: 'FAILURE' }]),
            ),
          });

          expect(result.stdout.trim()).toEqual('passed:0 failed:1 progress:0');
          expect(result.status).toBe(0);
        });
      });
    },
  );

  // .why = a skipped publish target fell through to the counts, where a skip
  //        settles, so a tag that published naught read passed
  given(
    '[case33] tag whose publish run was skipped, beside a green test run',
    () => {
      when('[t0] get_one_transport_status is called for the tag', () => {
        then('reads check=unfound, never check=passed', () => {
          const result = runWithGhValue({
            command: 'run list',
            value: [
              { name: 'publish', status: 'completed', conclusion: 'skipped' },
              { name: 'test', status: 'completed', conclusion: 'success' },
            ],
            args: ['tag', 'v1.2.3', ''],
          });

          expect(result.status).toBe(0);
          expect(result.stdout).toContain('check=unfound');
          expect(result.stdout).not.toContain('check=passed');
          expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
          expect(asSnapshotReadyWithAnsi(result.stderr)).toMatchSnapshot(
            `stderr`,
          );
        });
      });
    },
  );

  // .why = a completed check with no conclusion reads red; its red line must
  //        say why, never render a blank reason
  given('[case34] a completed check with no conclusion', () => {
    when('[t0] get_failed_checks is called directly', () => {
      then('lists it red, with the reason "no conclusion"', () => {
        const result = runFunctionOnValue({
          functionName: 'get_failed_checks',
          value: JSON.stringify(
            asPrStatus([{ status: 'COMPLETED', conclusion: '' }]),
          ),
        });

        expect(result.status).toBe(0);
        expect(JSON.parse(result.stdout)).toEqual([
          expect.objectContaining({
            name: 'check-1',
            conclusion: 'no conclusion',
          }),
        ]);
        expect(asSnapshotReadyWithAnsi(result.stdout)).toMatchSnapshot();
      });
    });
  });

  // .why = the wrapper is the one fix for every caller; a caller that reads a
  //        bare value (the merge commit oid in git.release.sh) is clamped here
  //        directly, apart from the pr status gate
  (['before', 'after'] as const).forEach((order, index) => {
    given(
      `[case${index + 35}] a bare-value gh read, hint ${order} the value`,
      () => {
        when('[t0] _gh_with_retry runs it', () => {
          then('returns the value alone, and leaves the hint on stderr', () => {
            const env = setupTestEnv();
            const ghPath = path.join(env.mockBinDir, 'gh');
            const hint = 'A new release of gh is available: 2.0.0';
            fs.writeFileSync(
              ghPath,
              [
                '#!/bin/bash',
                order === 'before' ? `echo "${hint}" >&2` : '',
                'echo "abc123def"',
                order === 'after' ? `echo "${hint}" >&2` : '',
                'exit 0',
              ].join('\n'),
            );
            fs.chmodSync(ghPath, '755');

            const result = runOperation(env, {
              operation: 'get_one_transport_status',
              functionName:
                "_gh_with_retry gh pr view 42 --json mergeCommit --jq '.mergeCommit.oid'",
              args: [],
            });
            env.cleanup();

            expect(result.status).toBe(0);
            expect(result.stdout.trim()).toEqual('abc123def');
            expect(result.stdout).not.toContain(hint);
          });
        });
      },
    );
  });
});

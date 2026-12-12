import { spawn, spawnSync } from 'child_process';
import { once } from 'events';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { setTimeout as sleep } from 'timers/promises';

import { configureTestGitUser } from '@src/.test/configureTestGitUser';

import {
  type Scene as GhScene,
  setGitReleaseUsesOrgAllowed,
  writeSceneGhMock,
} from './.test/infra/mockGh';
import { setGitBranchPushed } from './.test/infra/setGitBranchPushed';

/**
 * .what = release gates: any linked role registers a gate; a refusal stops the release
 * .why  = a release shipped while its checks sat stale. the seam lets a role
 *         say "not yet", and a gate that cannot answer never reads as a pass
 * .note = real fixture gates, real process, no mock of the gates or the bound
 */
jest.setTimeout(150000);

const SKILL_PATH = path.join(__dirname, 'git.release.sh');
const GATE_DIR = path.join(
  '.agent',
  'repo=fixture',
  'role=gater',
  'skills',
  'gates',
  'git.release',
);

type Scene = { tempDir: string; emptyBinDir: string; gateLog: string };

/**
 * .what = a temp repo on a feature branch, with one release use granted
 */
const genScene = (input: {
  slug: string;
  gates: Record<string, string>;
  strayGates?: Record<string, string>;
  gatesOfThisRepo?: Record<string, string>;
  recordGh?: boolean;
}): Scene => {
  const tempDir = genTempDir({ slug: input.slug, git: true });
  const emptyBinDir = path.join(tempDir, '.emptybin');
  fs.mkdirSync(emptyBinDir, { recursive: true });

  /**
   * .mock = gh, as a recorder that logs each call and exits 1
   * .why  = a refusal test must prove gh is never called after the gates stop the release,
   *         and a real gh would reach a real remote that a test must never touch
   * .real = git.release.p8.creds_absent.real_boundary.integration.test.ts runs the real gh boundary
   */
  if (input.recordGh)
    fs.writeFileSync(
      path.join(emptyBinDir, 'gh'),
      `#!/usr/bin/env bash\necho "$*" >> "${path.join(tempDir, '.gh.log')}"\nexit 1\n`,
      { mode: 0o755 },
    );
  const gateLog = path.join(tempDir, '.gate.log');
  fs.writeFileSync(gateLog, '');

  configureTestGitUser({ cwd: tempDir });
  spawnSync(
    'git',
    ['remote', 'add', 'origin', 'https://github.com/test/repo'],
    {
      cwd: tempDir,
    },
  );
  spawnSync(
    'git',
    ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main'],
    { cwd: tempDir },
  );
  spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], { cwd: tempDir });

  setGitReleaseUsesOrgAllowed({ tempDir });
  fs.mkdirSync(path.join(tempDir, '.meter'), { recursive: true });
  fs.writeFileSync(
    path.join(tempDir, '.meter', 'git.release.uses.jsonc'),
    JSON.stringify({ uses: 1 }),
  );

  const writeGates = (dir: string, gates: Record<string, string>) => {
    fs.mkdirSync(path.join(tempDir, dir), { recursive: true });
    for (const [name, body] of Object.entries(gates)) {
      fs.writeFileSync(path.join(tempDir, dir, `${name}.sh`), body);
    }
  };
  writeGates(GATE_DIR, input.gates);
  if (input.gatesOfThisRepo)
    writeGates(
      path.join(
        '.agent',
        'repo=.this',
        'role=any',
        'skills',
        'gates',
        'git.release',
      ),
      input.gatesOfThisRepo,
    );
  if (input.strayGates)
    writeGates(
      path.join('.agent', 'repo=fixture', 'role=gater', 'gates', 'git.release'),
      input.strayGates,
    );
  return { tempDir, emptyBinDir, gateLog };
};

/**
 * .what = a gate body: log each call, then answer
 */
const asGate = (input: { answer: string }): string =>
  `#!/usr/bin/env bash\necho "$(basename "$0") $* cwd=$(pwd)" >> "$GATE_LOG"\n${input.answer}\n`;

const asRefusal = asGate({
  answer:
    'echo "🦫 release blocked: 2 files are stale"\necho "   └─ fix: rhx fix.stale.files"\nexit 2',
});
const asPass = asGate({ answer: 'exit 0' });

const run = (input: {
  scene: Scene;
  args: string[];
  env?: Record<string, string>;
}): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync('bash', [SKILL_PATH, ...input.args], {
    cwd: input.scene.tempDir,
    timeout: 120000,
    env: {
      ...process.env,
      PATH: `${input.scene.emptyBinDir}:${process.env.PATH}`,
      TERM: 'dumb',
      HOME: input.scene.tempDir,
      GIT_RELEASE_TEST_MODE: 'true',
      GH_TOKEN: '',
      GITHUB_TOKEN: '',
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
      GATE_LOG: input.scene.gateLog,
      ...input.env,
    },
  });
  // a null status is a kill or a timeout, never an exit code: fail loud, so a
  // hung run cannot pass as the exit 1 a case expects
  if (result.status === null)
    throw new MalfunctionError('the skill did not exit on its own', {
      signal: result.signal,
      error: result.error?.message ?? null,
      args: input.args,
      hint: 'a hung skill is a defect in the skill or its gate: run the same args by hand and read what it waits on',
    });
  return {
    stdout: result.stdout?.toString() ?? '',
    stderr: result.stderr?.toString() ?? '',
    status: result.status,
  };
};

/**
 * .what = each line a gate wrote to the call log, in call order
 * .why  = a gate logs its own argv and cwd, so a test reads what it was called with
 */
const getGateCalls = (input: { scene: Scene }): string[] =>
  fs
    .readFileSync(input.scene.gateLog, 'utf-8')
    .split('\n')
    .filter((line) => line.length > 0);

/**
 * .what = the gate file name of each call, in call order
 * .why  = order and count are the claim; the argv tail is asserted apart
 */
const getGateCallSlugs = (input: { scene: Scene }): string[] =>
  Array.from(getGateCalls(input), (call) => call.split(' ')[0]!);

/**
 * .what = the release stamp as the meter file now says
 * .why  = a refusal must leave the stamp whole; the file is the proof
 */
const getStamp = (input: { scene: Scene }): unknown =>
  JSON.parse(
    fs.readFileSync(
      path.join(input.scene.tempDir, '.meter', 'git.release.uses.jsonc'),
      'utf-8',
    ),
  );

const APPLY = ['--mode', 'apply', '--dirty', 'allow'];

/**
 * .what = whether a process with this pid is live
 * .why  = the abort clamp must see a gate that outlives its release. only "no
 *         such process" reads as dead; any other error is rethrown, so a pid we
 *         may not signal never passes as gone
 */
const isPidAlive = (input: { pid: number }): boolean => {
  try {
    process.kill(input.pid, 0);
    return true;
  } catch (error) {
    // .note = no instanceof Error: jest's sandbox hands node-core errors a
    //         foreign Error class, so the check would pass a real ESRCH through
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ESRCH'
    )
      return false;
    throw error;
  }
};

type JourneyScene = { tempDir: string; fakeBinDir: string; gateLog: string };

/**
 * .what = a temp repo whose gh stand-in lets a passed apply reach the arm and spend the stamp
 * .why  = a clean render of a whole release, so a test pins what a caller sees, not a preflight crash
 * .mock = gh (the shared writeSceneGhMock scene) and the keyrack token reply
 * .why  = a real apply merges a real pr on a real remote, which a test must never do
 * .real = git.release.p8.creds_absent.real_boundary.integration.test.ts runs the real gh boundary
 */
const genJourneyScene = (input: { slug: string }): JourneyScene => {
  const tempDir = genTempDir({ slug: input.slug, git: true });
  const fakeBinDir = path.join(tempDir, '.fakebin');
  fs.mkdirSync(fakeBinDir, { recursive: true });
  const ghDir = path.join(tempDir, '.mock-gh');
  fs.mkdirSync(ghDir, { recursive: true });
  const ghScene: GhScene = {
    branch: 'feat',
    featPr: 'passed:wout-automerge',
  };
  // stateDir is the key writeSceneGhMock reads: a library api name
  writeSceneGhMock({
    scene: ghScene,
    mockBinDir: fakeBinDir,
    stateDir: ghDir,
  });

  // the keyrack stand-in a release asks for its token: the token is a placeholder,
  // since the gh stand-in never checks it and the real credential path is the p8 suite
  const rhachetMock = `#!/bin/bash\nif [[ "$1" == "keyrack" && "$2" == "get" ]]; then\n  echo '{"grant":{"key":{"secret":"mock-github-token"}}}'\n  exit 0\nfi\nexit 1\n`;
  fs.writeFileSync(path.join(fakeBinDir, 'rhachet'), rhachetMock, {
    mode: 0o755,
  });

  configureTestGitUser({ cwd: tempDir });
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
  spawnSync('git', ['checkout', '-b', 'turtle/feature-x'], { cwd: tempDir });
  setGitBranchPushed({ tempDir });
  setGitReleaseUsesOrgAllowed({ tempDir });
  fs.mkdirSync(path.join(tempDir, '.meter'), { recursive: true });
  fs.writeFileSync(
    path.join(tempDir, '.meter', 'git.release.uses.jsonc'),
    JSON.stringify({ uses: 1 }),
  );
  const gateLog = path.join(tempDir, '.gate.log');
  fs.writeFileSync(gateLog, '');
  fs.mkdirSync(path.join(tempDir, GATE_DIR), { recursive: true });
  return { tempDir, fakeBinDir, gateLog };
};

const runJourney = (input: {
  journey: JourneyScene;
  args: string[];
}): { stdout: string; stderr: string; status: number } => {
  const result = spawnSync('bash', [SKILL_PATH, ...input.args], {
    cwd: input.journey.tempDir,
    timeout: 120000,
    env: {
      ...process.env,
      PATH: `${input.journey.fakeBinDir}:${process.env.PATH}`,
      TERM: 'dumb',
      HOME: input.journey.tempDir,
      EHMPATHY_SEATURTLE_GITHUB_TOKEN: 'placeholder-token',
      GIT_RELEASE_TEST_MODE: 'true',
      GATE_LOG: input.journey.gateLog,
    },
  });
  if (result.status === null)
    throw new MalfunctionError('the skill did not exit on its own', {
      signal: result.signal,
      args: input.args,
      hint: 'run the same args by hand and read what it waits on',
    });
  return {
    stdout: result.stdout?.toString() ?? '',
    stderr: result.stderr?.toString() ?? '',
    status: result.status,
  };
};

/**
 * .what = the render with terminal color codes removed
 * .why  = a snapshot pins the words a caller reads, not the bytes of a color code
 */
const asPlainRender = (input: { text: string }): string =>
  input.text.replace(
    new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'),
    '',
  );

describe('git.release release gates', () => {
  given('[case1] no gate registered', () => {
    const scene = useBeforeAll(async () =>
      // a gh stand-in that logs its calls keeps the snapshot free of the real gh text
      genScene({ slug: 'gates-none', gates: {}, recordGh: true }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('no gates block is shown', () => {
        expect(res.stdout).not.toContain('release gates');
      });

      then('the stamp is untouched by the seam', () => {
        expect(getStamp({ scene })).toEqual({ uses: 1 });
      });

      then('the render matches snapshot: no gate, no gates block', () => {
        expect({
          status: res.status,
          stdout: res.stdout,
          stderr: res.stderr,
        }).toMatchSnapshot();
      });
    });
  });

  given('[case2] a gate that passes', () => {
    const scene = useBeforeAll(async () =>
      genScene({ slug: 'gates-pass', gates: { 'gate-ok': asPass } }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then(
        'the gate is called with --into, --from, --mode apply, at the repo root',
        () => {
          const calls = getGateCalls({ scene });
          expect(calls).toHaveLength(1);
          expect(calls[0]).toContain(
            'gate-ok.sh --into main --from turtle/feature-x --mode apply',
          );
          expect(calls[0]).toContain(`cwd=${fs.realpathSync(scene.tempDir)}`);
        },
      );

      then('the release goes on past the gates, with no gate refusal', () => {
        expect(res.stdout).not.toContain('blocked by 1 of 1 release gate');
        expect(res.stdout).toContain('fixture/gater gate-ok ✓');
      });

      then('the render matches snapshot: the pass footer', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] a gate that refuses', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-refuse',
        gates: { 'gate-no': asRefusal },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('exit 2, with the gate reason and fix on stdout and stderr', () => {
        expect(res.status).toBe(2);
        for (const stream of [res.stdout, res.stderr]) {
          expect(stream).toContain(
            '✋ ConstraintError: blocked by 1 of 1 release gate',
          );
          expect(stream).toContain('release blocked: 2 files are stale');
          expect(stream).toContain('fix: rhx fix.stale.files');
        }
      });

      then('the release stamp is not spent', () => {
        expect(getStamp({ scene })).toEqual({ uses: 1 });
      });

      then('no automerge is enabled: gh is never called', () => {
        const ghLog = path.join(scene.tempDir, '.gh.log');
        expect({
          ghCalls: fs.existsSync(ghLog)
            ? fs.readFileSync(ghLog, 'utf-8').trim()
            : '',
        }).toEqual({ ghCalls: '' });
      });

      then('the render matches snapshot', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case4] a gate that cannot answer', () => {
    when('[t0] it exits 1', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-exit1',
          gates: {
            'gate-bad': asGate({
              answer: 'echo "jq parse error" >&2\nexit 1',
            }),
          },
        }),
      );
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then(
        'exit 1, a malfunction, with its stderr shown; the stamp is kept',
        () => {
          expect(res.status).toBe(1);
          expect(res.stdout).toContain('💥 MalfunctionError');
          expect(res.stdout).toContain('exit 1');
          expect(res.stdout).toContain('jq parse error');
          expect(getStamp({ scene })).toEqual({ uses: 1 });
        },
      );

      then('the render matches snapshot: the malfunction block', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: the malfunction block', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });

    when('[t1] it exits 127 (an absent command)', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-exit127',
          gates: { 'gate-lost': asGate({ answer: 'exit 127' }) },
        }),
      );
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('an odd exit never reads as a pass: exit 1, names exit 127', () => {
        expect(res.status).toBe(1);
        expect(res.stdout).toContain('exit 127');
      });

      then('the render matches snapshot: an absent command', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: an absent command', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });

    when('[t2] it sleeps past the bound', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-slow',
          gates: { 'gate-slow': asGate({ answer: 'sleep 30' }) },
        }),
      );
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY, env: { RELEASE_GATE_BOUND_SECONDS: '1' } }),
      );

      then('exit 1, the render names the bound; the stamp is kept', () => {
        expect(res.status).toBe(1);
        expect(res.stdout).toContain('no answer in 1s');
        expect(getStamp({ scene })).toEqual({ uses: 1 });
      });

      then('the render matches snapshot: the bound fired', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: the bound fired', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] several gates, mixed answers', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-mixed',
        gates: {
          'a-refuse': asRefusal,
          'b-pass': asPass,
          'c-break': asGate({ answer: 'exit 3' }),
        },
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('every gate runs, in path order', () => {
        expect(getGateCallSlugs({ scene })).toEqual([
          'a-refuse.sh',
          'b-pass.sh',
          'c-break.sh',
        ]);
      });

      then('the worst answer wins: a malfunction outranks a refusal', () => {
        expect(res.status).toBe(1);
        expect(res.stdout).toContain(
          'blocked by 2 of 3 release gates; 1 could not answer',
        );
        expect(res.stdout).toContain('fixture/gater b-pass ✓');
      });

      then('the render matches snapshot: mixed answers', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: mixed answers', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case6] watch and retry run no gate', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-watch',
        gates: { 'gate-no': asRefusal },
        recordGh: true,
      }),
    );

    when('[t0] --watch, then --retry, with no apply', () => {
      const runs = useThen('both run', async () => ({
        watch: run({ scene, args: ['--watch'] }),
        retry: run({ scene, args: ['--retry'] }),
      }));

      then('the gate was never called', () => {
        expect(getGateCalls({ scene })).toEqual([]);
      });

      then('neither run came near a gate: no gate text on either', () => {
        for (const res of [runs.watch, runs.retry]) {
          expect(res.stdout).not.toContain('release gates');
          expect(res.stderr).not.toContain('release gates');
        }
      });

      then('the render matches snapshot: watch and retry run no gate', () => {
        expect({
          watch: {
            status: runs.watch.status,
            stdout: runs.watch.stdout,
            stderr: runs.watch.stderr,
          },
          retry: {
            status: runs.retry.status,
            stdout: runs.retry.stdout,
            stderr: runs.retry.stderr,
          },
        }).toMatchSnapshot();
      });
    });
  });

  given('[case7] plan with a gate that would refuse', () => {
    const sceneGated = useBeforeAll(async () =>
      genScene({
        slug: 'gates-plan',
        gates: { 'gate-no': asRefusal },
        recordGh: true,
      }),
    );
    const sceneBare = useBeforeAll(async () =>
      genScene({ slug: 'gates-plan-bare', gates: {}, recordGh: true }),
    );

    when('[t0] plan', () => {
      const gated = useThen('plan with a gate', async () =>
        run({ scene: sceneGated, args: ['--mode', 'plan'] }),
      );
      const bare = useThen('plan with no gate', async () =>
        run({ scene: sceneBare, args: ['--mode', 'plan'] }),
      );

      then('the gate is called with --mode plan', () => {
        expect(getGateCalls({ scene: sceneGated })[0]).toContain('--mode plan');
      });

      then('the footer previews the refusal', () => {
        expect(gated.stdout).toContain('🐚 release gates');
        expect(gated.stdout).toContain(
          'verdict: apply would be blocked by 1 of 1 gate',
        );
      });

      then('plan exits as it does with no gate', () => {
        expect(gated.status).toBe(bare.status);
      });

      then('the render matches snapshot: the plan preview', () => {
        expect(gated.stdout).toMatchSnapshot();
      });

      then('the render matches snapshot: plan with no gate', () => {
        // the whole answer, so a crash that gated and bare share cannot read as a pass
        expect({
          status: bare.status,
          stdout: bare.stdout,
          stderr: bare.stderr,
        }).toMatchSnapshot();
      });
    });
  });

  given('[case8] a gate shipped outside skills/', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-stray',
        gates: {},
        strayGates: { 'gate-no': asRefusal },
        recordGh: true,
      }),
    );

    when('[t0] plan', () => {
      const res = useThen('plan runs', async () =>
        run({ scene, args: ['--mode', 'plan'] }),
      );

      then('the gate is never called: only skills/gates/ is discovered', () => {
        expect(getGateCalls({ scene })).toEqual([]);
      });

      then('the plan ran whole, with no gates block in its answer', () => {
        expect(res.stdout).not.toContain('release gates');
        expect(res.stderr).not.toContain('release gates');
      });

      then('the render matches snapshot: a stray gate runs no gate', () => {
        expect({
          status: res.status,
          stdout: res.stdout,
          stderr: res.stderr,
        }).toMatchSnapshot();
      });
    });
  });

  given('[case10] a repo gates its own release, as .this/any', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-this-repo',
        gates: {},
        gatesOfThisRepo: { 'lockfile-fresh': asRefusal },
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('the repo gate is called and refuses, labelled .this/any', () => {
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('.this/any lockfile-fresh ✋ exit 2');
        expect(getGateCallSlugs({ scene })).toEqual(['lockfile-fresh.sh']);
      });

      then('the render matches snapshot: the .this/any refusal', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: the .this/any refusal', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case11] a refusal that names neither what blocks nor the fix', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-mute',
        gates: { 'gate-mute': asGate({ answer: 'exit 2' }) },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('the contract break is a malfunction: exit 1, stamp kept', () => {
        expect(res.status).toBe(1);
        expect(res.stdout).toContain('exit 2 with no reason');
        expect(getStamp({ scene })).toEqual({ uses: 1 });
      });

      then('the render matches snapshot: a mute refusal', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: a mute refusal', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case12] a bound override that would widen the contract', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-bound',
        gates: { 'gate-slow': asGate({ answer: 'sleep 12\nexit 0' }) },
        recordGh: true,
      }),
    );

    when('[t0] apply with a bound of 600s', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY, env: { RELEASE_GATE_BOUND_SECONDS: '600' } }),
      );

      then(
        'the bound stays at the 10s contract: the slow gate gets no answer',
        () => {
          expect(res.status).toBe(1);
          expect(res.stdout).toContain('no answer in 10s');
        },
      );

      then('the render matches snapshot: the bound stays at 10s', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: the bound stays at 10s', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case13] a gate reads the contract from the env', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-env',
        gates: {
          'gate-env': asGate({
            answer:
              'echo "env=$RELEASE_GATE_CONTRACT/$RELEASE_GATE_INTO/$RELEASE_GATE_FROM/$RELEASE_GATE_MODE" >> "$GATE_LOG"\nexit 0',
          }),
          // a helper a gate would source: the runner must skip it
          _lib: asGate({ answer: 'exit 1' }),
        },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      useThen('apply runs', async () => run({ scene, args: APPLY }));

      then('the env carries the contract version and the argv data', () => {
        expect(getGateCalls({ scene })).toContain(
          'env=1/main/turtle/feature-x/apply',
        );
      });

      then('a file that starts with _ is a helper, never a gate', () => {
        expect(getGateCallSlugs({ scene })).not.toContain('_lib.sh');
      });
    });
  });

  given('[case14] the journey: refuse, fix, pass with spend, watch', () => {
    /**
     * .what = one scene that carries one stamp through every step, with a gh stand-in
     *         that lets a passed apply reach the arm and spend the stamp
     */
    const journey = useBeforeAll(async () =>
      genJourneyScene({ slug: 'gates-journey' }),
    );

    const setGate = (input: { body: string }): void =>
      fs.writeFileSync(
        path.join(journey.tempDir, GATE_DIR, 'gate-journey.sh'),
        input.body,
      );
    const readStamp = (): unknown =>
      JSON.parse(
        fs.readFileSync(
          path.join(journey.tempDir, '.meter', 'git.release.uses.jsonc'),
          'utf-8',
        ),
      );
    const readGateCalls = (): string[] =>
      fs
        .readFileSync(journey.gateLog, 'utf-8')
        .split('\n')
        .filter((line) => line.length > 0);

    when('[t0] one stamp, a gate that refuses, then a fixed gate', () => {
      const steps = useThen('the journey runs', async () => {
        setGate({ body: asRefusal });
        const planned = runJourney({ journey, args: ['--mode', 'plan'] });
        const stampAfterPlan = readStamp();
        const callsAfterPlan = readGateCalls();
        const refused = runJourney({ journey, args: APPLY });
        const stampAfterRefusal = readStamp();

        setGate({ body: asPass });
        const callsBeforeApply = readGateCalls().length;
        const passed = runJourney({ journey, args: APPLY });
        const stampAfterPass = readStamp();
        const callsAfterApply = readGateCalls().length;

        runJourney({ journey, args: ['--watch'] });
        const callsAfterWatch = readGateCalls().length;
        return {
          planned,
          stampAfterPlan,
          callsAfterPlan,
          refused,
          stampAfterRefusal,
          passed,
          stampAfterPass,
          gateCallsByApply: callsAfterApply - callsBeforeApply,
          gateCallsByWatch: callsAfterWatch - callsAfterApply,
        };
      });

      then(
        'the plan previews the refusal, calls the gate in plan mode, and keeps the stamp',
        () => {
          expect(steps.planned.stdout).toContain(
            'verdict: apply would be blocked by 1 of 1 gate',
          );
          expect(steps.callsAfterPlan).toHaveLength(1);
          expect(steps.callsAfterPlan[0]).toContain('--mode plan');
          expect(steps.stampAfterPlan).toEqual({ uses: 1 });
        },
      );

      then('the refusal exits 2 and keeps the stamp whole', () => {
        expect(steps.refused.status).toBe(2);
        expect(steps.stampAfterRefusal).toEqual({ uses: 1 });
      });

      then('the fixed gate lets the apply through: exit 0, stamp spent', () => {
        expect(steps.passed.status).toBe(0);
        expect(steps.stampAfterPass).toMatchObject({ uses: 0 });
        expect(steps.gateCallsByApply).toBe(1);
      });

      then('the footers come in order: the gates, then the stamp', () => {
        const gatesAt = steps.passed.stdout.indexOf('🐚 release gates');
        const stampAt = steps.passed.stdout.indexOf('release stamp spent');
        expect(gatesAt).toBeGreaterThanOrEqual(0);
        expect(stampAt).toBeGreaterThan(gatesAt);
      });

      then('the watch calls no gate', () => {
        expect(steps.gateCallsByWatch).toBe(0);
      });

      then('the render matches snapshot: the pass with spend', () => {
        expect(asPlainRender({ text: steps.passed.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case15] no gate registered, a clean apply to the arm', () => {
    const journey = useBeforeAll(async () =>
      genJourneyScene({ slug: 'gates-none-clean' }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        runJourney({ journey, args: APPLY }),
      );

      then(
        'the release goes through and spends the stamp, as it does today',
        () => {
          expect(res.status).toBe(0);
          expect(
            JSON.parse(
              fs.readFileSync(
                path.join(journey.tempDir, '.meter', 'git.release.uses.jsonc'),
                'utf-8',
              ),
            ),
          ).toMatchObject({ uses: 0 });
        },
      );

      then('no gates block appears anywhere in the render', () => {
        expect(res.stdout).not.toContain('release gates');
        expect(res.stderr).not.toContain('release gates');
      });

      then('the render matches snapshot: no gate, a whole release', () => {
        expect(asPlainRender({ text: res.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case16] several gates, all pass', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-all-pass',
        gates: { 'a-pass': asPass, 'b-pass': asPass },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('every gate runs, in path order', () => {
        expect(getGateCallSlugs({ scene })).toEqual(['a-pass.sh', 'b-pass.sh']);
      });

      then('the footer counts every pass', () => {
        expect(res.stdout).toContain('verdict: 2 of 2 passed');
      });

      then('the render matches snapshot: the multi-gate pass footer', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case17] plan previews every verdict, into prod', () => {
    when('[t0] every gate passes', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-plan-pass',
          gates: { 'a-pass': asPass, 'b-pass': asPass },
          recordGh: true,
        }),
      );
      const res = useThen('plan runs', async () =>
        run({ scene, args: ['--into', 'prod', '--mode', 'plan'] }),
      );

      then('each gate is called with --into prod and --mode plan', () => {
        const calls = getGateCalls({ scene });
        expect(calls).toHaveLength(2);
        for (const call of calls)
          expect(call).toContain(
            '--into prod --from turtle/feature-x --mode plan',
          );
      });

      then('the footer says every gate passed', () => {
        expect(res.stdout).toContain('verdict: 2 of 2 passed');
      });

      then('the render matches snapshot: the plan pass preview', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t1] one gate passes and one cannot answer', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-plan-mixed',
          gates: {
            'a-pass': asPass,
            'b-break': asGate({ answer: 'echo "jq parse error" >&2\nexit 1' }),
          },
          recordGh: true,
        }),
      );
      const res = useThen('plan runs', async () =>
        run({ scene, args: ['--into', 'prod', '--mode', 'plan'] }),
      );

      then('the footer previews the malfunction apart from a refusal', () => {
        expect(res.stdout).toContain('fixture/gater a-pass ✓');
        expect(res.stdout).toContain(
          'verdict: apply would be blocked by 1 of 2 gates; 1 could not answer',
        );
      });

      then('the render matches snapshot: the plan malfunction preview', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t3] the only gate cannot answer', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-plan-lone-break',
          gates: {
            'a-break': asGate({ answer: 'echo "jq parse error" >&2\nexit 1' }),
          },
          recordGh: true,
        }),
      );
      const res = useThen('plan runs', async () =>
        run({ scene, args: ['--into', 'prod', '--mode', 'plan'] }),
      );

      then('the footer previews one malfunction of one gate', () => {
        expect(res.stdout).toContain(
          'verdict: apply would be blocked by 1 of 1 gate; 1 could not answer',
        );
      });

      then('the render matches snapshot: the lone malfunction preview', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t2] one gate refuses and one passes', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-plan-refuse-pass',
          gates: { 'a-refuse': asRefusal, 'z-pass': asPass },
          recordGh: true,
        }),
      );
      const res = useThen('plan runs', async () =>
        run({ scene, args: ['--into', 'prod', '--mode', 'plan'] }),
      );

      then(
        'the footer previews the refusal, with no malfunction suffix',
        () => {
          expect(res.stdout).toContain(
            'verdict: apply would be blocked by 1 of 2 gates',
          );
          expect(res.stdout).not.toContain('could not answer');
        },
      );

      then('the render matches snapshot: the plan refusal preview', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case19] into prod, one gate refuses and a pass runs last', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-prod-refuse-pass',
        gates: { 'a-refuse': asRefusal, 'z-pass': asPass },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({
          scene,
          args: ['--into', 'prod', '--mode', 'apply', '--dirty', 'allow'],
        }),
      );

      then('the release is refused, and gh is never called', () => {
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('blocked by 1 of 2 release gates');
        expect(res.stdout).not.toContain('could not answer');
      });

      then('the render matches snapshot: the multi-gate refusal', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then('the stderr render matches snapshot: the multi-gate refusal', () => {
        expect(res.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case21] the header names the target, whatever the answer', () => {
    when('[t0] into prod, the only gate cannot answer', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-prod-break',
          gates: { 'a-break': asGate({ answer: 'exit 3' }) },
          recordGh: true,
        }),
      );
      const res = useThen('apply runs', async () =>
        run({
          scene,
          args: ['--into', 'prod', '--mode', 'apply', '--dirty', 'allow'],
        }),
      );

      then('the header names prod and the class is a malfunction', () => {
        expect(res.status).toBe(1);
        expect(res.stdout).toContain('git.release --into prod --mode apply');
      });

      then('the render matches snapshot: a malfunction into prod', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });

    when('[t1] into main, two gates refuse', () => {
      const scene = useBeforeAll(async () =>
        genScene({
          slug: 'gates-main-two-refuse',
          gates: { 'a-refuse': asRefusal, 'b-refuse': asRefusal },
          recordGh: true,
        }),
      );
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('the count reads 2 of 2 release gates', () => {
        expect(res.status).toBe(2);
        expect(res.stdout).toContain('blocked by 2 of 2 release gates');
      });

      then('the render matches snapshot: two refusals into main', () => {
        expect(res.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case20] a gate that cannot answer and writes both streams', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-both-streams',
        gates: {
          'a-break': asGate({
            answer:
              'echo "reason on stdout"\necho "trace on stderr" >&2\nexit 1',
          }),
        },
        recordGh: true,
      }),
    );

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then('the quote joins both streams', () => {
        expect(res.stdout).toContain('reason on stdout');
        expect(res.stdout).toContain('trace on stderr');
        expect(res.status).toBe(1);
      });

      then('the render matches snapshot: both streams in one quote', () => {
        expect(res.stdout).toMatchSnapshot();
      });

      then(
        'the stderr render matches snapshot: both streams in one quote',
        () => {
          expect(res.stderr).toMatchSnapshot();
        },
      );
    });
  });

  given('[case18] a gate dir the release cannot read', () => {
    const scene = useBeforeAll(async () => {
      // a root user reads any dir, so the clamp would pass with no fault: fail loud
      if (process.getuid?.() === 0)
        throw new ConstraintError(
          'this test needs a non-root user: root reads every dir, so no dir is unreadable',
          { hint: 'run the suite as a normal user' },
        );
      const gen = genScene({
        slug: 'gates-unreadable',
        gates: { 'gate-no': asRefusal },
        recordGh: true,
      });
      // the role dir hides its gates from a glob when it cannot be searched
      fs.chmodSync(
        path.join(
          gen.tempDir,
          '.agent',
          'repo=fixture',
          'role=gater',
          'skills',
        ),
        0o000,
      );
      return gen;
    });
    afterAll(() => {
      // restore the dir so the temp tree can be removed
      fs.chmodSync(
        path.join(
          scene.tempDir,
          '.agent',
          'repo=fixture',
          'role=gater',
          'skills',
        ),
        0o755,
      );
    });

    when('[t0] apply', () => {
      const res = useThen('apply runs', async () =>
        run({ scene, args: APPLY }),
      );

      then(
        'a gate that cannot be found halts the release: exit 1, stamp kept',
        () => {
          expect(res.status).toBe(1);
          expect(res.stdout).toContain('the gates could not be found');
          expect(getStamp({ scene })).toEqual({ uses: 1 });
        },
      );

      then('no gate ran, and gh was never called', () => {
        expect(getGateCalls({ scene })).toEqual([]);
        expect(fs.existsSync(path.join(scene.tempDir, '.gh.log'))).toBe(false);
      });

      then('the render matches snapshot: gates that cannot be found', () => {
        expect(
          res.stdout.replace(/\S*gates-unreadable\.\w+/g, '<tempdir>'),
        ).toMatchSnapshot();
      });

      then(
        'the stderr render matches snapshot: gates that cannot be found',
        () => {
          expect(
            res.stderr.replace(/\S*gates-unreadable\.\w+/g, '<tempdir>'),
          ).toMatchSnapshot();
        },
      );
    });
  });

  given('[case9] a release aborted while a gate is in flight', () => {
    const scene = useBeforeAll(async () =>
      genScene({
        slug: 'gates-abort',
        gates: {
          'gate-slow': asGate({
            answer: 'echo $$ > "$GATE_PID"\nsleep 60\nexit 0',
          }),
        },
      }),
    );

    when('[t0] the release gets SIGTERM mid-gate', () => {
      const gatePid = useThen('the abort lands', async () => {
        const pidFile = path.join(scene.tempDir, '.gate.pid');
        const child = spawn('bash', [SKILL_PATH, ...APPLY], {
          cwd: scene.tempDir,
          env: {
            ...process.env,
            PATH: `${scene.emptyBinDir}:${process.env.PATH}`,
            TERM: 'dumb',
            HOME: scene.tempDir,
            GIT_RELEASE_TEST_MODE: 'true',
            GH_TOKEN: '',
            GITHUB_TOKEN: '',
            EHMPATHY_SEATURTLE_GITHUB_TOKEN: '',
            GATE_LOG: scene.gateLog,
            GATE_PID: pidFile,
          },
          stdio: 'ignore',
        });
        const closed = once(child, 'close');

        // wait until the gate is live and has said who it is
        for (let waited = 0; waited < 100; waited++) {
          if (
            fs.existsSync(pidFile) &&
            fs.readFileSync(pidFile, 'utf-8').trim().length > 0
          )
            break;
          await sleep(100);
        }
        const pid = Number(fs.readFileSync(pidFile, 'utf-8').trim());
        const wasAlive = isPidAlive({ pid });

        child.kill('SIGTERM');
        await closed;
        // the cut reaches the whole group at once; allow the kernel a beat
        await sleep(500);
        return { pid, wasAlive };
      });

      then('the gate was live when the abort landed', () => {
        expect({ wasAlive: gatePid.wasAlive }).toEqual({ wasAlive: true });
      });

      then('the gate does not outlive the release', () => {
        expect({ isAlive: isPidAlive({ pid: gatePid.pid }) }).toEqual({
          isAlive: false,
        });
      });
    });
  });
});

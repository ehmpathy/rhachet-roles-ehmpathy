import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the measure.hook.starts skill: its counts, its forwards, and its refusals
 * .why  = every "fewer processes" claim this repo makes rests on its counts; a count that
 *         drifts, or a refusal that reads as a measure, would ship a false claim
 * .note = a stub strace on PATH writes a known trace and records what it was handed, so the
 *         suite needs no ptrace grant and no strace install; the real strace is the skill's
 *         own dependency, named by its refusal in [case3]
 */
const SKILL = path.join(
  __dirname,
  '../../../.agent/repo=.this/role=any/skills/measure.hook.starts.sh',
);

// a trace of two starts (bash, then jq) and one fork, in strace -f form
const TRACE_LINES = [
  '101 execve("/usr/bin/bash", ["bash", "hook.sh"], 0x7ffd /* 9 vars */) = 0',
  '101 clone3({flags=CLONE_VM|CLONE_VFORK, exit_signal=SIGCHLD}, 88) = 102',
  '102 execve("/usr/bin/jq", ["jq", "-r", ".tool_name"], 0x7ffd /* 9 vars */) = 0',
];

const STUB_STRACE = `#!/bin/sh
out=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -e|-p) shift 2 ;;
    -*) shift ;;
    *) break ;;
  esac
done
cat > "$STUB_DIR/stdin.seen"
printf '%s' "\${SURF_SPOT:-}" > "$STUB_DIR/env.seen"
[ -n "\${STUB_EMPTY:-}" ] || printf '%s\\n' ${TRACE_LINES.map((line) => `'${line}'`).join(' ')} > "$out"
printf '%s' "\${STUB_ERR:-}" >&2
exit "\${STUB_RC:-0}"
`;

describe('measure.hook.starts.sh', () => {
  const scene = useBeforeAll(async () => {
    const tempDir = genTempDir({ slug: 'measure-hook-starts' });
    const stubDir = path.join(tempDir, 'stub-bin');
    fs.mkdirSync(stubDir, { recursive: true });
    fs.writeFileSync(path.join(stubDir, 'strace'), STUB_STRACE, {
      mode: 0o755,
    });
    const hook = path.join(tempDir, 'hook.sh');
    fs.writeFileSync(hook, '#!/usr/bin/env bash\nexit 0\n');
    const bash = spawnSync('bash', ['-c', 'command -v bash'], {
      encoding: 'utf-8',
    }).stdout.trim();
    const runSkill = (input: {
      args: string[];
      path: string;
      env?: Record<string, string>;
    }) => {
      const result = spawnSync(bash, [SKILL, ...input.args], {
        cwd: tempDir,
        encoding: 'utf-8',
        env: { ...process.env, ...input.env, STUB_DIR: stubDir, PATH: input.path },
      });
      return {
        code: result.status ?? 1,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    };
    const pathWithStub = `${stubDir}:${process.env.PATH ?? ''}`;
    // the temp dir and the pid differ per run; mask both, so the render reads the same anywhere
    const asStable = (input: { stdout: string }): string =>
      input.stdout
        .split(tempDir)
        .join('<temp>')
        .split(String(process.pid))
        .join('<pid>');
    return { tempDir, stubDir, hook, runSkill, pathWithStub, asStable };
  });

  given('[case1] a hook run under the trace', () => {
    when('[t0] the trace has two starts and one fork', () => {
      const result = useBeforeAll(async () => {
        const run = scene.runSkill({
          args: [
            '--hook',
            scene.hook,
            '--stdin',
            '{"tool_name":"Read"}',
            '--env',
            'SURF_SPOT=trestles',
          ],
          path: scene.pathWithStub,
        });
        return {
          run,
          stdinSeen: fs.readFileSync(
            path.join(scene.stubDir, 'stdin.seen'),
            'utf-8',
          ),
          envSeen: fs.readFileSync(
            path.join(scene.stubDir, 'env.seen'),
            'utf-8',
          ),
        };
      });
      then('it counts each execve as a start and each clone as a fork', () => {
        expect(result.run.code).toEqual(0);
        expect(result.run.stdout).toContain('├─ starts: 2 (execve)');
        expect(result.run.stdout).toContain('├─ forks: 1');
      });
      then('it names each program started, by its base name', () => {
        expect(result.run.stdout).toContain('bash×1');
        expect(result.run.stdout).toContain('jq×1');
      });
      then('it hands the hook the stdin and the env it was given', () => {
        expect(result.stdinSeen).toEqual('{"tool_name":"Read"}');
        expect(result.envSeen).toEqual('trestles');
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.run.stdout })).toMatchSnapshot();
      });
    });

    when('[t1] the hook exits 2', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({
          args: ['--hook', scene.hook],
          path: scene.pathWithStub,
          env: { STUB_RC: '2' },
        }),
      );
      then('the measure still succeeds and names the hook exit', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toContain('└─ exit: 2');
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
      });
    });

    when('[t2] the payload comes from a file', () => {
      const result = useBeforeAll(async () => {
        const payload = path.join(scene.tempDir, 'payload.json');
        fs.writeFileSync(payload, '{"tool_name":"Write"}');
        const run = scene.runSkill({
          args: ['--hook', scene.hook, '--stdin-from', payload],
          path: scene.pathWithStub,
        });
        return {
          run,
          stdinSeen: fs.readFileSync(
            path.join(scene.stubDir, 'stdin.seen'),
            'utf-8',
          ),
        };
      });
      then('the hook reads the file text as its stdin', () => {
        expect(result.run.code).toEqual(0);
        expect(result.stdinSeen).toEqual('{"tool_name":"Write"}');
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.run.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case2] a live pid traced over a window', () => {
    when('[t0] the attach succeeds', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({
          args: ['--pid', String(process.pid), '--seconds', '1'],
          path: scene.pathWithStub,
        }),
      );
      then('it counts the trace and names the pid as its target', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toContain(
          `├─ target: pid ${process.pid}, 1s`,
        );
        expect(result.stdout).toContain('├─ starts: 2 (execve)');
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
      });
    });

    when('[t1] the attach is not permitted', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({
          args: ['--pid', String(process.pid), '--seconds', '1'],
          path: scene.pathWithStub,
          env: {
            STUB_ERR:
              'strace: attach: ptrace(PTRACE_SEIZE, 1): Operation not permitted\n',
          },
        }),
      );
      then('it fails loud as a malfunction, never as zero starts', () => {
        expect(result.code).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: strace could not attach to pid',
        );
        expect(result.stdout).not.toContain('starts:');
      });
      then('it writes the same refusal to stderr', () => {
        expect(result.stderr).toEqual(result.stdout);
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
      });
    });

    when('[t2] strace fails with a fault that names no attach', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({
          args: ['--pid', String(process.pid), '--seconds', '1'],
          path: scene.pathWithStub,
          env: { STUB_ERR: 'strace: -o: write error\n', STUB_RC: '1' },
        }),
      );
      then('it fails loud as a malfunction, never as zero starts', () => {
        expect(result.code).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: strace failed on pid',
        );
        expect(result.stdout).not.toContain('starts:');
        expect(result.stderr).toEqual(result.stdout);
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case4] a hook run whose trace records no start', () => {
    when('[t0] strace writes an empty trace', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({
          args: ['--hook', scene.hook],
          path: scene.pathWithStub,
          env: { STUB_EMPTY: '1' },
        }),
      );
      then('it fails loud as a malfunction, never as zero starts', () => {
        expect(result.code).toEqual(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: strace recorded no start',
        );
        expect(result.stdout).not.toContain('starts:');
        expect(result.stderr).toEqual(result.stdout);
      });
      then('the output matches the snapshot', () => {
        expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
      });
    });
  });

  given('[case5] a human asks for help', () => {
    when('[t0] --help', () => {
      const result = useBeforeAll(async () =>
        scene.runSkill({ args: ['--help'], path: scene.pathWithStub }),
      );
      then('it exits 0 and names the usage', () => {
        expect(result.code).toEqual(0);
        expect(result.stdout).toContain('rhx measure.hook.starts --hook <path>');
      });
      then('the help matches the snapshot', () => {
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] an input the skill refuses', () => {
    const cases: {
      title: string;
      args: (input: { hook: string }) => string[];
      noStrace?: true;
      expected: string;
    }[] = [
      {
        title: 'no strace on PATH',
        args: ({ hook }) => ['--hook', hook],
        noStrace: true,
        expected: 'strace is not installed',
      },
      {
        title: 'a --hook that names no file',
        args: () => ['--hook', 'reef/absent.sh'],
        expected: '--hook names no file: reef/absent.sh',
      },
      {
        title: 'no --hook and no --pid',
        args: () => [],
        expected: '--hook names no file: <none>',
      },
      {
        title: 'a --stdin-from that names no file',
        args: ({ hook }) => ['--hook', hook, '--stdin-from', 'reef/absent.json'],
        expected: '--stdin-from names no file: reef/absent.json',
      },
      {
        title: 'a --pid with no whole-number --seconds',
        args: () => ['--pid', String(process.pid), '--seconds', 'soon'],
        expected: '--pid names no live process, or --seconds is no whole number',
      },
      {
        title: 'an unknown argument',
        args: () => ['--wave', 'big'],
        expected: 'unknown argument: --wave',
      },
      // a value flag as the last arg: the refusal, never a raw `shift` fault
      {
        title: 'a bare --hook',
        args: () => ['--hook'],
        expected: '--hook names no file: <none>',
      },
      {
        title: 'a bare --seconds',
        args: () => ['--pid', String(process.pid), '--seconds'],
        expected: '--pid names no live process, or --seconds is no whole number',
      },
    ];
    cases.map((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        const result = useBeforeAll(async () => {
          // a PATH with no strace: an empty dir, since the refusal is builtins alone
          const bareDir = path.join(scene.tempDir, `bare-bin-${index}`);
          fs.mkdirSync(bareDir, { recursive: true });
          return scene.runSkill({
            args: thisCase.args({ hook: scene.hook }),
            path: thisCase.noStrace ? bareDir : scene.pathWithStub,
          });
        });
        then('it exits 2 with a ConstraintError that names the fix', () => {
          expect(result.code).toEqual(2);
          expect(result.stdout).toContain(
            `✋ ConstraintError: ${thisCase.expected}`,
          );
          expect(result.stdout).toContain('└─ fix: ');
          expect(scene.asStable({ stdout: result.stdout })).toMatchSnapshot();
        });
        then('it writes the same refusal to stderr', () => {
          expect(result.stderr).toEqual(result.stdout);
        });
      }),
    );
  });
});

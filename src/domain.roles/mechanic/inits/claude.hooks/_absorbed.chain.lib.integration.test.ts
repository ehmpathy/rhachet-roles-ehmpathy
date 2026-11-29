import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the merge rules of _absorbed.chain.lib.sh, each proven with stub checks
 * .why  = every doubt path of check-permissions and forbid-on-write ends here; the parity
 *         suites drive it with real checks, which seldom crash or emit a json decision, so
 *         those two rules would drift unseen. each guarantee of its header gets a case
 */
const LIB = path.join(__dirname, '_absorbed.chain.lib.sh');

type StubCheck = { name: string; stdout: string; stderr: string; code: number };

describe('_absorbed.chain.lib.sh', () => {
  const scene = useBeforeAll(async () => {
    const tempDir = genTempDir({ slug: 'absorbed-chain-lib' });

    // a stub check: records the payload, its args, and its head switch, then prints and exits as told
    const genStub = (input: StubCheck): string => {
      const file = path.join(tempDir, `${input.name}.sh`);
      const seen = path.join(tempDir, `${input.name}.seen`);
      fs.writeFileSync(
        file,
        [
          '#!/usr/bin/env bash',
          `cat > ${JSON.stringify(seen)}`,
          `printf '[%s]' "$@" >> ${JSON.stringify(seen)}`,
          `printf '%s' "\${MECHANIC_HOOK_FAST_HEAD:-unset}" >> ${JSON.stringify(seen)}`,
          // %b reads the \n that JSON.stringify leaves as two chars
          `printf '%b' ${JSON.stringify(input.stdout)}`,
          `printf '%b' ${JSON.stringify(input.stderr)} >&2`,
          `exit ${input.code}`,
          '',
        ].join('\n'),
      );
      return file;
    };

    // the host env, with no head switch of its own
    const { MECHANIC_HOOK_FAST_HEAD: _headHost, ...envHost } = process.env;

    // source the lib, then run the chain on the given checks
    const runChain = (input: {
      checks: string[];
      self: string;
      stdin: string;
      args: string[];
      env?: Record<string, string>;
    }) => {
      const result = spawnSync(
        'bash',
        [
          '-c',
          [
            `source ${JSON.stringify(LIB)}`,
            'IFS=$\'\\n\' read -r -d "" -a ABSORBED_CHAIN_HOOKS <<< "$CHECKS" || true',
            'ABSORBED_CHAIN_SELF="$SELF"',
            'ABSORBED_CHAIN_STDIN="$PAYLOAD"',
            'ABSORBED_CHAIN_LABEL=probe',
            'run_absorbed_chain "$@"',
          ].join('\n'),
          'chain',
          ...input.args,
        ],
        {
          encoding: 'utf-8',
          env: {
            ...envHost,
            CHECKS: input.checks.join('\n'),
            SELF: input.self,
            PAYLOAD: input.stdin,
            ...input.env,
          },
        },
      );
      return {
        code: result.status ?? 1,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    };

    const readSeen = (name: string): string =>
      fs.readFileSync(path.join(tempDir, `${name}.seen`), 'utf-8');

    // a slow check: it would outrun any window, so only the chain's bound can stop it
    const slowCheck = path.join(tempDir, 'slow.sh');
    fs.writeFileSync(slowCheck, '#!/usr/bin/env bash\nsleep 30\nexit 0\n');

    // a PATH with every tool the chain and its checks call, save `timeout` (a bare macos)
    const binNoTimeout = path.join(tempDir, 'bin-no-timeout');
    fs.mkdirSync(binNoTimeout);
    for (const tool of ['bash', 'cat', 'mktemp', 'rm', 'sleep']) {
      const found = spawnSync('bash', ['-c', `type -P ${tool}`], {
        encoding: 'utf-8',
      }).stdout.trim();
      if (!found)
        throw new MalfunctionError(`fixture: ${tool} is absent on this host`, {
          hint: `install ${tool}; the no-timeout PATH links each tool the chain calls`,
        });
      fs.symlinkSync(found, path.join(binNoTimeout, tool));
    }

    // a slow self body: it starts a grandchild (as a body's git or jq would), names its pid,
    // then waits on it, so only a stop of the whole process group ends the grandchild too
    const slowSelfPidFile = path.join(tempDir, 'slow-self.child.pid');
    const slowSelf = path.join(tempDir, 'slow-self.sh');
    fs.writeFileSync(
      slowSelf,
      [
        '#!/usr/bin/env bash',
        'sleep 30 &',
        `echo "$!" > ${JSON.stringify(slowSelfPidFile)}`,
        'wait',
        'exit 0',
        '',
      ].join('\n'),
    );

    return {
      genStub,
      runChain,
      readSeen,
      slowCheck,
      binNoTimeout,
      slowSelf,
      slowSelfPidFile,
    };
  });

  /**
   * .what = whether a pid names a live process (a zombie counts as gone)
   * .note = reads /proc, so it is true only on linux, where ci runs
   */
  const isProcessLive = (input: { pid: number }): boolean => {
    // a pid gone between two reads has no /proc entry: ENOENT alone means gone
    const stat = (() => {
      try {
        return fs.readFileSync(`/proc/${input.pid}/stat`, 'utf-8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    })();
    if (stat === null) return false;
    const close = stat.lastIndexOf(')');
    return stat.slice(close + 2, close + 3) !== 'Z';
  };

  /**
   * .what = wait up to 2s for a pid to be gone; a TERM lands within a moment
   */
  const isProcessGoneSoon = async (input: {
    pid: number;
  }): Promise<boolean> => {
    for (const _ of Array.from({ length: 20 })) {
      if (!isProcessLive(input)) return true;
      await new Promise((done) => setTimeout(done, 100));
    }
    return !isProcessLive(input);
  };

  given('[case1] every check permits', () => {
    when('[t0] two checks and a self body each print a line', () => {
      const result = useBeforeAll(async () => {
        const checks = [
          scene.genStub({ name: 'c1a', stdout: 'swell ', stderr: '', code: 0 }),
          scene.genStub({ name: 'c1b', stdout: 'tide ', stderr: '', code: 0 }),
        ];
        const self = scene.genStub({
          name: 'c1self',
          stdout: 'wind',
          stderr: '',
          code: 0,
        });
        const run = scene.runChain({
          checks,
          self,
          stdin: '{"tool_name":"Bash"}',
          args: ['--mode', 'hook'],
        });
        return {
          run,
          seen: {
            a: scene.readSeen('c1a'),
            b: scene.readSeen('c1b'),
            self: scene.readSeen('c1self'),
          },
        };
      });
      then('it exits 0 with every stdout, in order', () => {
        expect(result.run).toEqual({
          code: 0,
          stdout: 'swell tide wind',
          stderr: '',
        });
      });
      then(
        'each check reads the same payload, with no args, head as set',
        () => {
          expect(result.seen.a).toEqual('{"tool_name":"Bash"}\n[]unset');
          expect(result.seen.b).toEqual('{"tool_name":"Bash"}\n[]unset');
        },
      );
      then('the self body runs last, with the head off and the args', () => {
        expect(result.seen.self).toEqual(
          '{"tool_name":"Bash"}\n[--mode][hook]off',
        );
      });
    });
  });

  given('[case2] a check blocks', () => {
    when('[t0] one blocks, one crashes, one emits a json decision', () => {
      const result = useBeforeAll(async () =>
        scene.runChain({
          checks: [
            scene.genStub({
              name: 'c2a',
              stdout: 'ok',
              stderr: 'crash text\n',
              code: 1,
            }),
            scene.genStub({
              name: 'c2b',
              stdout: '',
              stderr: 'blocked text\n',
              code: 2,
            }),
            scene.genStub({
              name: 'c2c',
              stdout: '{"decision":"x"}',
              stderr: '',
              code: 0,
            }),
          ],
          self: '',
          stdin: '{}',
          args: [],
        }),
      );
      then('the block wins: exit 2, no stdout, even a json decision', () => {
        expect(result.code).toEqual(2);
        expect(result.stdout).toEqual('');
      });
      then('stderr names the blocker first, then the crash', () => {
        expect(result.stderr).toEqual('blocked text\ncrash text\n');
      });
    });

    when('[t1] two block', () => {
      const result = useBeforeAll(async () =>
        scene.runChain({
          checks: [
            scene.genStub({
              name: 'c2d',
              stdout: '',
              stderr: 'first\n',
              code: 2,
            }),
            scene.genStub({
              name: 'c2e',
              stdout: '',
              stderr: 'second\n',
              code: 2,
            }),
          ],
          self: '',
          stdin: '{}',
          args: [],
        }),
      );
      then('stderr names each blocker, in order', () => {
        expect(result).toEqual({
          code: 2,
          stdout: '',
          stderr: 'first\nsecond\n',
        });
      });
    });
  });

  given('[case3] no check blocks', () => {
    when('[t0] two emit a json decision and another crashes', () => {
      const result = useBeforeAll(async () =>
        scene.runChain({
          checks: [
            scene.genStub({ name: 'c3a', stdout: 'note', stderr: '', code: 0 }),
            scene.genStub({
              name: 'c3b',
              stdout: '{"a":1}',
              stderr: '',
              code: 0,
            }),
            scene.genStub({
              name: 'c3c',
              stdout: '{"b":2}',
              stderr: '',
              code: 0,
            }),
            scene.genStub({
              name: 'c3d',
              stdout: '',
              stderr: 'crash\n',
              code: 3,
            }),
          ],
          self: '',
          stdin: '{}',
          args: [],
        }),
      );
      then('the first json decision is the whole stdout; exit 0', () => {
        expect(result).toEqual({ code: 0, stdout: '{"a":1}', stderr: '' });
      });
    });

    when('[t1] one crashes, with no json decision', () => {
      const result = useBeforeAll(async () =>
        scene.runChain({
          checks: [
            scene.genStub({
              name: 'c3e',
              stdout: 'note',
              stderr: 'quiet\n',
              code: 0,
            }),
            scene.genStub({
              name: 'c3f',
              stdout: '',
              stderr: 'crash\n',
              code: 3,
            }),
          ],
          self: '',
          stdin: '{}',
          args: [],
        }),
      );
      then('it exits with the crash code and the crash stderr alone', () => {
        expect(result).toEqual({ code: 3, stdout: '', stderr: 'crash\n' });
      });
    });
  });

  given('[case4] an absorbed check is absent', () => {
    when('[t0] the chain names a file that does not exist', () => {
      const result = useBeforeAll(async () =>
        scene.runChain({
          checks: ['/reef/absent.sh'],
          self: '',
          stdin: '{}',
          args: [],
        }),
      );
      then('it blocks loud on both streams and names the absent check', () => {
        expect(result.code).toEqual(2);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: probe could not find the absorbed check /reef/absent.sh',
        );
        // a fault of the chain itself, no check's verdict: it owes both streams
        expect(result.stdout).toEqual(result.stderr);
      });
      then('the absent-check render matches its snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });
  });

  given('[case5] a check that would outrun the window', () => {
    // a 2s window: the slow check must be stopped well before its own 30s end
    const runSlow = (input: { path: string | null }) => {
      const startedAt = Math.floor(Date.now() / 1000);
      const began = Date.now();
      const result = scene.runChain({
        checks: [scene.slowCheck],
        self: '',
        stdin: '{}',
        args: [],
        env: {
          ABSORBED_CHAIN_STARTED_AT: `${startedAt}`,
          ABSORBED_CHAIN_DEADLINE: '2',
          ...(input.path ? { PATH: input.path } : {}),
        },
      });
      return { ...result, elapsedMs: Date.now() - began };
    };

    when('[t0] the host has `timeout`', () => {
      const result = useBeforeAll(async () => runSlow({ path: null }));
      then(
        'the check is stopped inside the window, and the call blocks',
        () => {
          expect(result.code).toEqual(2);
          expect(result.stderr).toContain(
            '💥 MalfunctionError: probe stopped the absorbed check slow.sh at the end of its 2s window',
          );
          expect(result.elapsedMs).toBeLessThan(6000);
        },
      );
      then('the slow-check render matches its snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] the host has no `timeout`', () => {
      const result = useBeforeAll(async () =>
        runSlow({ path: scene.binNoTimeout }),
      );
      then(
        'the watchdog stops the check inside the window, and the call blocks, never a quiet permit',
        () => {
          expect(result.code).toEqual(2);
          expect(result.stderr).toContain(
            '💥 MalfunctionError: probe stopped the absorbed check slow.sh at the end of its 2s window',
          );
          expect(result.elapsedMs).toBeLessThan(6000);
        },
      );
    });
  });

  given('[case6] a self body that would outrun the window', () => {
    // begin by 1s, end by 3s: the self body begins in time, then hangs on a grandchild
    const runSlowSelf = async (input: { path: string | null }) => {
      fs.rmSync(scene.slowSelfPidFile, { force: true });
      const startedAt = Math.floor(Date.now() / 1000);
      const began = Date.now();
      const result = scene.runChain({
        checks: [],
        self: scene.slowSelf,
        stdin: '{}',
        args: [],
        env: {
          ABSORBED_CHAIN_STARTED_AT: `${startedAt}`,
          ABSORBED_CHAIN_DEADLINE: '1',
          ABSORBED_CHAIN_END_BY: '3',
          ...(input.path ? { PATH: input.path } : {}),
        },
      });
      const elapsedMs = Date.now() - began;
      const grandchild = Number(
        fs.readFileSync(scene.slowSelfPidFile, 'utf-8').trim(),
      );
      const isGrandchildGone = await isProcessGoneSoon({ pid: grandchild });
      return { ...result, elapsedMs, isGrandchildGone };
    };

    when('[t0] the host has `timeout`', () => {
      const result = useBeforeAll(async () => runSlowSelf({ path: null }));
      then('the body is stopped at the end-by, and the call blocks', () => {
        expect(result.code).toEqual(2);
        expect(result.stderr).toContain(
          '💥 MalfunctionError: probe stopped its own body at the end of its 3s window',
        );
        expect(result.elapsedMs).toBeLessThan(7000);
      });
      then('the body grandchild is stopped with it', () => {
        expect(result.isGrandchildGone).toEqual(true);
      });
      then('the slow-body render matches its snapshot', () => {
        expect(result.stderr).toMatchSnapshot();
      });
    });

    when('[t1] the host has no `timeout`', () => {
      const result = useBeforeAll(async () =>
        runSlowSelf({ path: scene.binNoTimeout }),
      );
      then(
        'the watchdog stops the body at the end-by, and the call blocks, never a quiet permit',
        () => {
          expect(result.code).toEqual(2);
          expect(result.stderr).toContain(
            '💥 MalfunctionError: probe stopped its own body at the end of its 3s window',
          );
          expect(result.elapsedMs).toBeLessThan(7000);
        },
      );
      then(
        'the watchdog stops the body grandchild too, by process group',
        () => {
          expect(result.isGrandchildGone).toEqual(true);
        },
      );
    });
  });
});

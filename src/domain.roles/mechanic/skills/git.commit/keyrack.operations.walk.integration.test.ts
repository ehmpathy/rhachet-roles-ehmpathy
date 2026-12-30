import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

const operationsPath = path.join(__dirname, 'keyrack.operations.sh');

/**
 * .what = integration tests for the ehmpath robot + email predicates
 * .why = these two bars gate the ambient spot: a person's gh login, or a box
 *        with no ehmpath email, must never pay as the robot
 */
describe('keyrack.operations.sh :: is_ehmpath_robot_login + is_ehmpath_email', () => {
  /**
   * .what = the raw exit code of a predicate: 0 is a match, 1 is a non-match
   * .why = any other code (a crash, an unbound var, a 127) is a fault, so it
   *        must never read as a clean non-match
   */
  const runPredicate = (fn: string, value: string): number | null => {
    const result = spawnSync(
      'bash',
      ['-c', `source "${operationsPath}"; ${fn} "$1"`, 'bash', value],
      { encoding: 'utf-8' as const, stdio: ['pipe', 'pipe', 'pipe'] },
    );
    return result.status;
  };

  const LOGIN_CASES = [
    { login: 'seaturtle[bot]', robot: true },
    { login: 'ehm-a-seaturtle[bot]', robot: true },
    { login: 'ehm-seaturtle', robot: true },
    { login: 'bert', robot: false },
    { login: 'ehm-seaturtle-impostor', robot: false },
    { login: '', robot: false },
  ];
  given('[case1] a list of gh logins', () => {
    when('[t0] is_ehmpath_robot_login runs on each', () => {
      LOGIN_CASES.forEach((thisCase) =>
        then(
          `login '${thisCase.login}' is ${thisCase.robot ? '' : 'not '}an ehmpath robot`,
          () => {
            expect(runPredicate('is_ehmpath_robot_login', thisCase.login)).toBe(
              thisCase.robot ? 0 : 1,
            );
          },
        ),
      );
    });
  });

  const EMAIL_CASES = [
    { email: 'seaturtle@ehmpath.com', ehmpath: true },
    { email: 'Crew@EhmPath.com', ehmpath: true },
    {
      email: '295111357+ehm-a-seaturtle[bot]@users.noreply.github.com',
      ehmpath: true,
    },
    {
      email: '259600029+ehm-seaturtle@users.noreply.github.com',
      ehmpath: true,
    },
    { email: 'bert@example.com', ehmpath: false },
    { email: 'bert@ehmpath.com.example.com', ehmpath: false },
    { email: '', ehmpath: false },
  ];
  given('[case2] a list of git emails', () => {
    when('[t0] is_ehmpath_email runs on each', () => {
      EMAIL_CASES.forEach((thisCase) =>
        then(
          `email '${thisCase.email}' is ${thisCase.ehmpath ? '' : 'not '}an ehmpath email`,
          () => {
            expect(runPredicate('is_ehmpath_email', thisCase.email)).toBe(
              thisCase.ehmpath ? 0 : 1,
            );
          },
        ),
      );
    });
  });
});

/**
 * .what = integration tests for the token walk: fetch_github_token_ambient and
 *         fetch_github_token_by_auth
 * .why = each --auth value must read exactly its spots, pay from the first hit,
 *        and name one miss line per spot read
 *
 * .mock = the `rhachet` keyrack communicator and the `gh` cli, on the subprocess PATH
 * .why  = the walk's job is to sort keyrack + gh answers into a token or a named
 *         miss; a real keyrack or a real gh login cannot give each answer on
 *         demand, and no test may read a real gh token. the fakes stub ONLY those
 *         two boundaries; the walk's bash logic runs unfaked under set -euo pipefail.
 * .real = keyrack.operations.walk.real.integration.test.ts walks the ambient spot
 *         against the real gh cli on an empty config dir (no credential read)
 */
describe('keyrack.operations.sh :: the token walk', () => {
  const RHACHET_GRANTED = `#!/usr/bin/env bash
echo '{"grant":{"key":{"secret":"ghs_keyrackfake"}}}'
exit 0
`;
  const RHACHET_LOCKED = `#!/usr/bin/env bash
echo "error: keyrack is locked" >&2
exit 1
`;
  const GH_STUB = `#!/usr/bin/env bash
echo "$*" >> "$STUB_GH_LOG"
if [[ "$1 $2" == "auth token" ]]; then
  if [[ -n "\${STUB_GH_AUTH_EXIT:-}" ]]; then echo "gh: command broke" >&2; exit "$STUB_GH_AUTH_EXIT"; fi
  [[ -n "\${STUB_GH_TOKEN:-}" ]] || exit 1
  echo "$STUB_GH_TOKEN"
  exit 0
fi
if [[ "$1 $2" == "api graphql" ]]; then
  if [[ "\${STUB_GH_GRAPHQL_FAIL:-}" == "1" ]]; then echo "HTTP 401: Bad credentials" >&2; exit 1; fi
  if [[ -n "\${STUB_GH_REFUSE_TOKEN:-}" && "\${GH_TOKEN:-}" == "$STUB_GH_REFUSE_TOKEN" ]]; then echo "HTTP 401: Bad credentials" >&2; exit 1; fi
  if [[ -n "\${STUB_GH_FAULT_TOKEN:-}" && "\${GH_TOKEN:-}" == "$STUB_GH_FAULT_TOKEN" ]]; then
    [[ -n "\${STUB_GH_FAULT_REPLY:-}" ]] && echo "$STUB_GH_FAULT_REPLY" >&2
    exit "\${STUB_GH_FAULT_EXIT:-1}"
  fi
  echo "$STUB_GH_LOGIN"
  exit 0
fi
exit 9
`;

  /**
   * .what = run one walk call in a temp git repo with a fake rhachet and a stub gh
   * .why = each case drives the two boundaries to exact answers
   */
  const runWalk = (input: {
    call: string;
    rhachet: string;
    email: string | null;
    gh: Record<string, string>;
    stubDeclared?: boolean;
    corruptGitConfig?: boolean;
    // the mktemp calls that succeed before the stub mktemp fails (absent = real mktemp)
    mktempOkCalls?: number;
  }): {
    token: string;
    spot: string;
    miss: string;
    ghCalls: string;
    exitCode: number;
  } => {
    const tempDir = genTempDir({ slug: 'keyrack-walk-test', git: true });
    const fakeBin = path.join(tempDir, 'node_modules', '.bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.writeFileSync(path.join(fakeBin, 'rhachet'), input.rhachet);
    fs.chmodSync(path.join(fakeBin, 'rhachet'), '755');
    const stubBin = path.join(tempDir, '.stub-bin');
    fs.mkdirSync(stubBin, { recursive: true });
    fs.writeFileSync(path.join(stubBin, 'gh'), GH_STUB);
    fs.chmodSync(path.join(stubBin, 'gh'), '755');
    if (input.mktempOkCalls !== undefined) {
      // .mock = mktemp: the first N calls are real; each one after fails
      fs.writeFileSync(
        path.join(stubBin, 'mktemp'),
        `#!/usr/bin/env bash
count_file="$STUB_MKTEMP_COUNT"
count=$(cat "$count_file" 2>/dev/null || echo 0)
count=$((count + 1))
echo "$count" > "$count_file"
if [[ "$count" -gt "$STUB_MKTEMP_OK" ]]; then echo "mktemp: cannot create temp file" >&2; exit 1; fi
PATH="$STUB_REAL_PATH" exec mktemp "$@"
`,
      );
      fs.chmodSync(path.join(stubBin, 'mktemp'), '755');
    }

    // cut off global + system git config, so the repo's own config is the box
    const gitEnv = {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
    };
    spawnSync('git', ['config', '--unset', 'user.email'], {
      cwd: tempDir,
      env: gitEnv,
    });
    if (input.email !== null)
      spawnSync('git', ['config', 'user.email', input.email], {
        cwd: tempDir,
        env: gitEnv,
      });
    if (input.corruptGitConfig)
      fs.appendFileSync(path.join(tempDir, '.git', 'config'), '\n[broken\n');

    const outDir = path.join(tempDir, '.out');
    fs.mkdirSync(outDir, { recursive: true });
    const bashCode = `
      set -euo pipefail
      source "${operationsPath}"
      { ${input.call}; } > "${outDir}/token"
    `;
    const result = spawnSync('bash', ['-c', bashCode], {
      cwd: tempDir,
      encoding: 'utf-8' as const,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...gitEnv,
        PATH: `${stubBin}:${process.env.PATH}`,
        NODE_ENV: 'test',
        EHMPATH_GH_STUB: input.stubDeclared === false ? '' : '1',
        STUB_GH_LOG: path.join(outDir, 'gh.calls.log'),
        STUB_MKTEMP_COUNT: path.join(outDir, 'mktemp.count'),
        STUB_MKTEMP_OK: String(input.mktempOkCalls ?? 0),
        STUB_REAL_PATH: process.env.PATH ?? '',
        ...input.gh,
      },
    });
    const readOut = (name: string): string => {
      const file = path.join(outDir, name);
      return fs.existsSync(file) ? fs.readFileSync(file, 'utf-8').trim() : '';
    };
    return {
      token: readOut('token'),
      spot: readOut('spot'),
      miss: readOut('miss'),
      ghCalls: readOut('gh.calls.log'),
      exitCode: result.status ?? 1,
    };
  };

  const OUT = 'spot_file=.out/spot miss_file=.out/miss';
  const AMBIENT = 'fetch_github_token_ambient miss_file=.out/miss || true';
  const byAuth = (auth: string) =>
    `fetch_github_token_by_auth auth=${auth} ${OUT}`;
  const ROBOT_GH = {
    STUB_GH_TOKEN: 'gho_ambientfake',
    STUB_GH_LOGIN: 'ehm-seaturtle',
  };

  given('[case1] the ambient spot on an ehmpath box', () => {
    when('[t0] gh is logged in as ehm-seaturtle', () => {
      then('the token pays, with no miss', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
        });
        expect(result.exitCode).toBe(0);
        expect(result.token).toBe('gho_ambientfake');
        expect(result.miss).toBe('');
      });
    });
    when('[t1] gh is logged in as a person', () => {
      then('the spot misses and names the login', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: { STUB_GH_TOKEN: 'gho_bertfake', STUB_GH_LOGIN: 'bert' },
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe('gh login bert is not an ehmpath robot login');
      });
    });
    when('[t2] gh has no login', () => {
      then('the spot misses with no login', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: {},
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe('ehmpath email, but gh has no login');
      });
    });
    when('[t3] gh itself faults with exit 127', () => {
      then('the miss names the fault, never "no login"', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: { STUB_GH_AUTH_EXIT: '127' },
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe(
          '`gh auth token` failed (exit 127): gh: command broke',
        );
      });
    });
    when('[t4] the graphql viewer read fails', () => {
      then('the spot fails closed', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: { STUB_GH_TOKEN: 'gho_stalefake', STUB_GH_GRAPHQL_FAIL: '1' },
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe(
          'the gh login could not be read (graphql viewer failed): HTTP 401: Bad credentials',
        );
      });
    });
  });

  given('[case2] the ambient spot on a box with no ehmpath email', () => {
    when('[t0] the email is a person email', () => {
      then('gh is never read', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'bert@example.com',
          gh: ROBOT_GH,
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe(
          'git config user.email = bert@example.com, not an ehmpath email',
        );
        expect(result.ghCalls).toBe('');
      });
    });
    when('[t1] the email is unset', () => {
      then('the miss says so, and gh is never read', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: null,
          gh: ROBOT_GH,
        });
        expect(result.miss).toBe('git config user.email is unset');
        expect(result.ghCalls).toBe('');
      });
    });
    when('[t2] the git config is corrupt', () => {
      then('the miss names the fault, never "unset"', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
          corruptGitConfig: true,
        });
        expect(result.token).toBe('');
        expect(result.miss).toMatch(
          /^`git config user\.email` failed \(exit \d+\): /,
        );
        expect(result.miss).not.toContain('unset');
        expect(result.ghCalls).toBe('');
      });
    });
  });

  given('[case3] NODE_ENV=test with no stub gh declared', () => {
    when('[t0] the ambient spot is read', () => {
      then('it refuses before gh runs', () => {
        const result = runWalk({
          call: AMBIENT,
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
          stubDeclared: false,
        });
        expect(result.token).toBe('');
        expect(result.miss).toContain('refused under NODE_ENV=test');
        expect(result.ghCalls).toBe('');
      });
    });
  });

  given('[case4] fetch_github_token_by_auth, per --auth value', () => {
    when('[t0] as-ehmpath with keyrack granted', () => {
      then(
        'keyrack pays after github accepts it; the gh login is never read',
        () => {
          // contract replaced: a keyrack token is now checked against github
          // (one graphql viewer read), so a stale one can fall through ([t9])
          const result = runWalk({
            call: byAuth('as-ehmpath'),
            rhachet: RHACHET_GRANTED,
            email: 'seaturtle@ehmpath.com',
            gh: ROBOT_GH,
          });
          expect(result.token).toBe('ghs_keyrackfake');
          expect(result.spot).toBe('keyrack');
          expect(result.ghCalls).toContain('api graphql');
          expect(result.ghCalls).not.toContain('auth token');
        },
      );
    });
    when(
      '[t9] as-ehmpath, github refuses the keyrack token, a robot gh login',
      () => {
        then('the keyrack miss names the refusal, and ambient pays', () => {
          const result = runWalk({
            call: byAuth('as-ehmpath'),
            rhachet: RHACHET_GRANTED,
            email: 'seaturtle@ehmpath.com',
            gh: { ...ROBOT_GH, STUB_GH_REFUSE_TOKEN: 'ghs_keyrackfake' },
          });
          expect(result.exitCode).toBe(0);
          expect(result.token).toBe('gho_ambientfake');
          expect(result.spot).toBe('ambient');
        });
      },
    );
    when(
      '[t10] as-ehmpath, github refuses the keyrack token, a person email',
      () => {
        then(
          'the walk misses with both lines, so the caller may fall to as-human',
          () => {
            const result = runWalk({
              call: byAuth('as-ehmpath'),
              rhachet: RHACHET_GRANTED,
              email: 'bert@example.com',
              gh: { ...ROBOT_GH, STUB_GH_REFUSE_TOKEN: 'ghs_keyrackfake' },
            });
            expect(result.exitCode).toBe(0);
            expect(result.token).toBe('');
            expect(result.miss.split('\n')).toEqual([
              'keyrack: granted, but github refused the token: HTTP 401: Bad credentials',
              'ambient: git config user.email = bert@example.com, not an ehmpath email',
            ]);
          },
        );
      },
    );
    when(
      '[t11] as-ehmpath-via-keyrack, github refuses the keyrack token',
      () => {
        then('the pin stays a pin: one keyrack line, no ambient read', () => {
          const result = runWalk({
            call: byAuth('as-ehmpath-via-keyrack'),
            rhachet: RHACHET_GRANTED,
            email: 'seaturtle@ehmpath.com',
            gh: { ...ROBOT_GH, STUB_GH_REFUSE_TOKEN: 'ghs_keyrackfake' },
          });
          expect(result.token).toBe('');
          expect(result.miss).toBe(
            'keyrack: granted, but github refused the token: HTTP 401: Bad credentials',
          );
          expect(result.ghCalls).not.toContain('auth token');
        });
      },
    );
    when(
      '[t12] as-ehmpath, github answers the keyrack check with a 5xx, a robot gh login',
      () => {
        then('the keyrack miss is no refusal, and ambient pays', () => {
          const result = runWalk({
            call: byAuth('as-ehmpath'),
            rhachet: RHACHET_GRANTED,
            email: 'seaturtle@ehmpath.com',
            gh: {
              ...ROBOT_GH,
              STUB_GH_FAULT_TOKEN: 'ghs_keyrackfake',
              STUB_GH_FAULT_REPLY: 'HTTP 502: Bad Gateway',
            },
          });
          expect(result.exitCode).toBe(0);
          expect(result.token).toBe('gho_ambientfake');
          expect(result.spot).toBe('ambient');
        });
      },
    );
    when(
      '[t13] as-ehmpath-via-keyrack, github answers the keyrack check with a 5xx',
      () => {
        then('the miss says github could not be asked, never refused', () => {
          const result = runWalk({
            call: byAuth('as-ehmpath-via-keyrack'),
            rhachet: RHACHET_GRANTED,
            email: 'seaturtle@ehmpath.com',
            gh: {
              ...ROBOT_GH,
              STUB_GH_FAULT_TOKEN: 'ghs_keyrackfake',
              STUB_GH_FAULT_REPLY: 'HTTP 502: Bad Gateway',
            },
          });
          expect(result.token).toBe('');
          expect(result.miss).toBe(
            'keyrack: granted, but github could not be asked: HTTP 502: Bad Gateway',
          );
          expect(result.miss).not.toContain('refused');
        });
      },
    );
    when('[t14] as-ehmpath-via-keyrack, the keyrack check times out', () => {
      then('the miss names the timeout, never a refusal', () => {
        // .note = timeout(1) exits 124 on its bound; the stub exits 124 to stand for it
        const result = runWalk({
          call: byAuth('as-ehmpath-via-keyrack'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: {
            ...ROBOT_GH,
            STUB_GH_FAULT_TOKEN: 'ghs_keyrackfake',
            STUB_GH_FAULT_EXIT: '124',
          },
        });
        expect(result.token).toBe('');
        expect(result.miss).toMatch(
          /^keyrack: granted, but github could not be asked: timed out after \d+s$/,
        );
      });
    });
    when(
      '[t15] as-ehmpath, the keyrack check fails with no reply, a person email',
      () => {
        then(
          'both lines stand, and the keyrack line asks no human for a new key',
          () => {
            const result = runWalk({
              call: byAuth('as-ehmpath'),
              rhachet: RHACHET_GRANTED,
              email: 'bert@example.com',
              gh: {
                ...ROBOT_GH,
                STUB_GH_FAULT_TOKEN: 'ghs_keyrackfake',
                STUB_GH_FAULT_EXIT: '1',
              },
            });
            expect(result.exitCode).toBe(0);
            expect(result.token).toBe('');
            expect(result.miss.split('\n')).toEqual([
              'keyrack: granted, but github could not be asked: gh exit 1, no reply',
              'ambient: git config user.email = bert@example.com, not an ehmpath email',
            ]);
          },
        );
      },
    );
    when('[t1] as-ehmpath with keyrack locked and a robot gh login', () => {
      then('ambient pays', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath'),
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
        });
        expect(result.token).toBe('gho_ambientfake');
        expect(result.spot).toBe('ambient');
      });
    });
    when('[t2] as-ehmpath with both spots dry', () => {
      then('the miss names both spots, keyrack first', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath'),
          rhachet: RHACHET_LOCKED,
          email: 'bert@example.com',
          gh: {},
        });
        expect(result.token).toBe('');
        const lines = result.miss.split('\n');
        expect(lines).toHaveLength(2);
        expect(lines[0]).toMatch(/^keyrack: not granted/);
        expect(lines[1]).toBe(
          'ambient: git config user.email = bert@example.com, not an ehmpath email',
        );
      });
    });
    when('[t3] as-ehmpath-via-keyrack with keyrack locked', () => {
      then('the ambient spot is never read', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath-via-keyrack'),
          rhachet: RHACHET_LOCKED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
        });
        expect(result.token).toBe('');
        expect(result.miss).toMatch(/^keyrack: not granted/);
        expect(result.miss).not.toContain('ambient:');
        expect(result.ghCalls).toBe('');
      });
    });
    when('[t4] as-ehmpath-via-ambient with keyrack granted', () => {
      then('keyrack is never read; ambient pays', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath-via-ambient'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
        });
        expect(result.token).toBe('gho_ambientfake');
        expect(result.spot).toBe('ambient');
      });
    });
    when('[t5] as-ehmpath-via-ambient with a person gh login', () => {
      then('only the ambient line is named', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath-via-ambient'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: { STUB_GH_TOKEN: 'gho_bertfake', STUB_GH_LOGIN: 'bert' },
        });
        expect(result.token).toBe('');
        expect(result.miss).toBe(
          'ambient: gh login bert is not an ehmpath robot login',
        );
      });
    });
    when('[t6] the ambient read cannot make its scratch file', () => {
      then('the walk exits 3, a fault, never a named miss', () => {
        // the walk makes two scratch files; the ambient read makes the third
        const result = runWalk({
          call: byAuth('as-ehmpath-via-ambient'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
          mktempOkCalls: 2,
        });
        expect(result.exitCode).toBe(3);
        expect(result.token).toBe('');
        expect(result.miss).toBe('');
      });
    });
    when('[t7] the walk cannot make its first scratch file', () => {
      then('the walk exits 3 before any spot is read', () => {
        const result = runWalk({
          call: byAuth('as-ehmpath'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
          mktempOkCalls: 0,
        });
        expect(result.exitCode).toBe(3);
        expect(result.ghCalls).toBe('');
      });
    });
    when('[t8] as-human', () => {
      then('no spot is read', () => {
        const result = runWalk({
          call: byAuth('as-human'),
          rhachet: RHACHET_GRANTED,
          email: 'seaturtle@ehmpath.com',
          gh: ROBOT_GH,
        });
        expect(result.token).toBe('');
        expect(result.spot).toBe('');
        expect(result.ghCalls).toBe('');
      });
    });
  });
});

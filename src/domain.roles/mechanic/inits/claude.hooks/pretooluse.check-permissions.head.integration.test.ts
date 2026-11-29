import { spawnSync } from 'child_process';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  asDispatched,
  asMergedVerdict,
  type HookRun,
} from '@src/.test/asDispatched';

/**
 * .what = parity of the merged check-permissions (fast head on) with the hooks it replaced
 * .why  = the merge drops four registrations and adds a fast path; a parity miss would admit or
 *         refuse wrongly on every Bash call. each payload runs through the prior set (the four
 *         forbid checks and the body, each alone, merged as hooks.dispatch merges separate
 *         rules) and through the merged hook, cold and warm; exit, stdout, and stderr must match
 * .note = the oracle merge (asDispatched) is the dispatcher's documented rule, written apart
 *         from the hook's own merge
 */
const HOOKS_DIR = __dirname;
const HOOK = path.join(HOOKS_DIR, 'pretooluse.check-permissions.sh');
const ABSORBED = [
  'pretooluse.forbid-test-background.sh',
  'pretooluse.forbid-sedreplace-special-chars.sh',
  'pretooluse.forbid-suspicious-shell-syntax.sh',
  'pretooluse.forbid-stderr-redirect.sh',
].map((name) => path.join(HOOKS_DIR, name));

// the allowlist of the fixture: prefixes and exact patterns, as a clone's settings contain them
const ALLOW = [
  'Bash(ls:*)',
  'Bash(git status)',
  'Bash(git log:*)',
  'Bash(rhx:*)',
  'Bash(echo:*)',
  'Bash(cat:*)',
  'Bash(npm run test:*)',
  'Bash(MESSAGE=:*)',
];

// a payload of the shape claude code sends, with the extra keys it carries
const asPayload = (input: {
  command: string;
  extra?: Record<string, unknown>;
}): string =>
  JSON.stringify({
    session_id: 's1',
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command: input.command, ...(input.extra ?? {}) },
    tool_use_id: 'u1',
  });

const CASES: { title: string; stdin: string; flags?: string[] }[] = [
  // clean and allowed: the fast path
  { title: 'an exact allow', stdin: asPayload({ command: 'git status' }) },
  { title: 'a prefix allow', stdin: asPayload({ command: 'ls -la src' }) },
  {
    title: 'a compound of allows',
    stdin: asPayload({ command: 'ls src && git log --oneline | cat' }),
  },
  {
    title: 'a prefix that ends in a non-word char',
    stdin: asPayload({ command: 'MESSAGE=hi rhx surf' }),
  },
  {
    title: 'a description and an effort object beside the command',
    stdin: JSON.stringify({
      session_id: 's1',
      effort: { level: 'medium' },
      tool_name: 'Bash',
      tool_input: { command: 'ls', description: 'list the reef' },
    }),
  },
  {
    title: 'escapes the head decodes',
    stdin: asPayload({ command: 'echo "a \\"quoted\\" wave"\tls /reef\nls' }),
  },
  {
    title: 'a newline inside the command, the end newline cut',
    stdin: asPayload({ command: 'ls src\ngit status\n' }),
  },
  // clean, not allowed: the body owes the block
  { title: 'an unpaved command', stdin: asPayload({ command: 'curlx surf' }) },
  {
    title: 'a lookalike of a prefix',
    stdin: asPayload({ command: 'lsx src' }),
  },
  {
    title: 'one unpaved part of a compound',
    stdin: asPayload({ command: 'ls src; curlx surf || git status' }),
  },
  {
    title: 'a quoted operator stays in its part',
    stdin: asPayload({ command: "echo 'a && b' | curlx" }),
  },
  // the four absorbed checks: doubt, the chain
  { title: 'a stderr redirect', stdin: asPayload({ command: 'ls src 2>&1' }) },
  {
    title: 'git.repo.test in the background',
    stdin: asPayload({
      command: 'rhx git.repo.test --what unit',
      extra: { run_in_background: true },
    }),
  },
  {
    title: 'git.repo.test in the foreground',
    stdin: asPayload({ command: 'rhx git.repo.test --what unit' }),
  },
  {
    title: 'sedreplace with a brace',
    stdin: asPayload({
      command: "rhx sedreplace --old '{ wave }' --new 'tide'",
    }),
  },
  {
    title: 'sedreplace via @stdin',
    stdin: asPayload({
      command: "echo x | rhx sedreplace --old @stdin --new '(y)'",
    }),
  },
  { title: 'a redirect', stdin: asPayload({ command: 'ls > out.txt' }) },
  {
    title: 'a process substitution',
    stdin: asPayload({ command: 'cat <(ls)' }),
  },
  { title: 'an array assign', stdin: asPayload({ command: 'X=(a b) ls' }) },
  { title: 'a dollar quote', stdin: asPayload({ command: "echo $'a'" }) },
  { title: 'a command sub', stdin: asPayload({ command: 'echo $(ls)' }) },
  { title: 'a backtick', stdin: asPayload({ command: 'echo `ls`' }) },
  { title: 'two quotes in sequence', stdin: asPayload({ command: "echo ''" }) },
  {
    title: 'an echo of a quoted dash',
    stdin: asPayload({ command: "echo '-n' x" }),
  },
  {
    title: 'a quoted redirect char, inert to the shell',
    stdin: asPayload({ command: "echo 'a > b'" }),
  },
  // shapes the head does not read: doubt, the chain
  {
    title: 'a unicode escape',
    stdin: '{"tool_name":"Bash","tool_input":{"command":"echo \\u00e9"}}',
  },
  { title: 'raw unicode', stdin: asPayload({ command: 'echo 🌊 surf' }) },
  {
    title: 'a nested object in tool_input',
    stdin: asPayload({ command: 'ls', extra: { meta: { deep: { x: 1 } } } }),
  },
  {
    title: 'a second command key',
    stdin:
      '{"tool_name":"Bash","tool_input":{"command":"ls","command":"curlx"}}',
  },
  { title: 'an empty command', stdin: asPayload({ command: '' }) },
  {
    title: 'a payload with no command',
    stdin: '{"tool_name":"Read","tool_input":{"file_path":"x"}}',
  },
  { title: 'invalid json', stdin: '{"tool_name":"Bash",' },
  { title: 'empty stdin', stdin: '' },
  // modes the head does not judge: the body alone, as before
  {
    title: 'SOFTNUDGE of an unpaved command',
    stdin: asPayload({ command: 'curlx surf' }),
    flags: ['--mode', 'SOFTNUDGE'],
  },
  {
    title: 'LOOKUP of an allowed command',
    stdin: asPayload({ command: 'git status' }),
    flags: ['--mode', 'LOOKUP'],
  },
];

describe('pretooluse.check-permissions.sh · fast head', () => {
  given('[case1] a repo whose allowlist paves a few commands', () => {
    const scene = useBeforeAll(async () => {
      const tempDir = genTempDir({ slug: 'check-permissions-head', git: true });
      fs.mkdirSync(path.join(tempDir, '.claude'), { recursive: true });
      fs.writeFileSync(
        path.join(tempDir, '.claude', 'settings.json'),
        JSON.stringify({ permissions: { allow: ALLOW } }),
      );
      const { CLAUDE_CONFIG_DIR: _configDir, ...envRest } = process.env;
      const env = { ...envRest, HOME: path.join(tempDir, 'home') };
      const recordPath = path.join(
        tempDir,
        '.claude',
        'permission.nudges.local.json',
      );
      const cacheDir = path.join(tempDir, '.agent', '.cache');
      // one hook run; each starts with no nudge record, so no run reads as a retry
      const runOne = (input: {
        hook: string;
        stdin: string;
        flags: string[];
        head: 'on' | 'off';
        pathDirs?: string;
      }): HookRun => {
        fs.rmSync(recordPath, { force: true });
        const result = spawnSync('bash', [input.hook, ...input.flags], {
          cwd: tempDir,
          input: input.stdin,
          encoding: 'utf-8',
          env: {
            ...env,
            MECHANIC_HOOK_FAST_HEAD: input.head,
            ...(input.pathDirs ? { PATH: input.pathDirs } : {}),
          },
        });
        return {
          code: result.status ?? 1,
          stdout: result.stdout ?? '',
          stderr: result.stderr ?? '',
        };
      };
      // a bin dir with every host program but jq: bash and the core utils stay, so a refusal
      // names the absent jq and never an absent shell
      const genBinDirSansJq = (): string => {
        const binDir = path.join(tempDir, 'nojq-bin');
        if (fs.existsSync(binDir)) return binDir;
        fs.mkdirSync(binDir, { recursive: true });
        const namesLinked = new Set<string>(['jq']);
        (process.env.PATH ?? '')
          .split(':')
          .filter((dir) => dir && fs.existsSync(dir))
          .forEach((dir) =>
            fs.readdirSync(dir).forEach((name) => {
              if (namesLinked.has(name)) return;
              namesLinked.add(name);
              fs.symlinkSync(path.join(dir, name), path.join(binDir, name));
            }),
          );
        return binDir;
      };
      // a bin dir whose jq sleeps 2s before each call: every absorbed check turns slow, as on a
      // loaded host, so the doubt path would outrun the 10s window if aught were unbounded
      // .mock = jq, a 2s sleep in front of the real jq; the jq-less bin dir drops it outright
      // .why  = a slow host and an absent jq cannot be called up on demand with the real jq on PATH
      // .real = every other case in this suite runs the real jq
      const genBinDirSlowJq = (): string => {
        const binDir = path.join(tempDir, 'slowjq-bin');
        if (fs.existsSync(binDir)) return binDir;
        fs.mkdirSync(binDir, { recursive: true });
        const realJq = spawnSync('bash', ['-c', 'type -P jq'], {
          encoding: 'utf-8',
        }).stdout.trim();
        if (!realJq) throw new Error('fixture: no jq on the host PATH to wrap');
        fs.writeFileSync(
          path.join(binDir, 'jq'),
          `#!/bin/bash\nsleep 2\nexec "${realJq}" "$@"\n`,
          { mode: 0o755 },
        );
        return binDir;
      };
      return { runOne, cacheDir, genBinDirSansJq, genBinDirSlowJq };
    });

    when(
      '[t0] the doubt path runs on a host where each jq call is slow',
      () => {
        const result = useBeforeAll(async () => {
          const startedAt = Date.now();
          const run = scene.runOne({
            hook: HOOK,
            stdin: asPayload({ command: 'echo surf 2>&1' }),
            flags: [],
            head: 'on',
            pathDirs: `${scene.genBinDirSlowJq()}:${process.env.PATH ?? ''}`,
          });
          return { run, elapsedMs: Date.now() - startedAt };
        });
        then(
          'it blocks, exit 2, and ends well inside the 10s harness window, never a kill read as a permit',
          () => {
            expect(result.run.code).toEqual(2);
            expect(result.elapsedMs).toBeLessThan(9000);
            expect(result.run.stderr).toContain('window');
          },
        );
        // .note = which of the three stops fires first rides on host speed; the snapshot masks
        //         only that choice, so the label, the class, and the fix stay pinned
        const WINDOW_STOP =
          /check-permissions (ran out of its \d+s window before every check ran|stopped the absorbed check \S+ at the end of its \d+s window|stopped its own body at the end of its \d+s window)/;
        then(
          'the window-stop render names the real hook and one of its three stops',
          () => {
            expect(result.run.stderr).toMatch(WINDOW_STOP);
          },
        );
        then('the window-stop render matches its snapshot', () => {
          expect(
            result.run.stderr.replace(
              WINDOW_STOP,
              'check-permissions <window stop>',
            ),
          ).toMatchSnapshot();
        });
      },
    );

    // .why = every split costs more per byte as the command grows; a ~32 KiB compound took ~22s
    //        through the doubt path and the body, past the harness kill, which reads as a permit
    when('[t1] a compound of thousands of allowed parts, past 8 KiB', () => {
      const result = useBeforeAll(async () => {
        const startedAt = Date.now();
        const run = scene.runOne({
          hook: HOOK,
          stdin: asPayload({ command: Array(4000).fill('ls src').join('; ') }),
          flags: [],
          head: 'on',
        });
        return { run, elapsedMs: Date.now() - startedAt };
      });
      then(
        'it refuses loud on both streams, exit 2, well inside the 10s window',
        () => {
          expect(result.run.code).toEqual(2);
          expect(result.run.stdout).toContain(
            '✋ ConstraintError: this command is too large for the permission check',
          );
          expect(result.run.stderr).toEqual(result.run.stdout);
          expect(result.elapsedMs).toBeLessThan(9000);
          expect(result.run.stdout).toMatchSnapshot();
        },
      );
    });
    when('[t2] a compound just under 8 KiB of allowed parts', () => {
      const result = useBeforeAll(async () =>
        scene.runOne({
          hook: HOOK,
          stdin: asPayload({ command: Array(900).fill('ls src').join('; ') }),
          flags: [],
          head: 'on',
        }),
      );
      then('the cap leaves it to the gates as before: no size refusal', () => {
        expect(result.stdout).not.toContain(
          'too large for the permission check',
        );
      });
    });

    when('[t3] the hook runs on a host with no jq', () => {
      const result = useBeforeAll(async () =>
        scene.runOne({
          hook: HOOK,
          stdin: asPayload({ command: 'curlx surf' }),
          flags: [],
          head: 'on',
          pathDirs: scene.genBinDirSansJq(),
        }),
      );
      then(
        'it blocks, exit 2, and names the absent jq, never a bad payload',
        () => {
          expect(result.code).toEqual(2);
          expect(result.stderr).toContain(
            'PreToolUse hook requires jq, which was not found on PATH',
          );
          expect(result.stderr).not.toContain('is not valid json');
          expect(result.stderr).not.toContain('retry the call');
          expect(result.stderr).toMatchSnapshot();
        },
      );
    });

    CASES.map((thisCase, index) =>
      // the four named whens above take [t0]..[t3]
      when(`[t${4 + index}] ${thisCase.title}`, () => {
        const result = useBeforeAll(async () => {
          const flags = thisCase.flags ?? [];
          // the prior set: each absorbed check (the gate modes only), then the body
          const isGate = !flags.includes('LOOKUP');
          const prior = asMergedVerdict([
            ...(isGate ? ABSORBED : []).map((hook) =>
              scene.runOne({
                hook,
                stdin: thisCase.stdin,
                flags: [],
                head: 'off',
              }),
            ),
            scene.runOne({
              hook: HOOK,
              stdin: thisCase.stdin,
              flags,
              head: 'off',
            }),
          ]);
          fs.rmSync(scene.cacheDir, { recursive: true, force: true });
          const cold = scene.runOne({
            hook: HOOK,
            stdin: thisCase.stdin,
            flags,
            head: 'on',
          });
          const warm = scene.runOne({
            hook: HOOK,
            stdin: thisCase.stdin,
            flags,
            head: 'on',
          });
          // claude reads what the dispatcher prints, for the merged rule as for the prior set
          return {
            prior,
            cold: asDispatched([cold]),
            warm: asDispatched([warm]),
          };
        });
        then(
          'the merged hook, cold, gives the prior verdict byte for byte',
          () => {
            expect(result.cold).toEqual(result.prior);
          },
        );
        then(
          'the merged hook, warm, gives the prior verdict byte for byte',
          () => {
            expect(result.warm).toEqual(result.prior);
          },
        );
      }),
    );
  });

  given('[case2] the suspicious-syntax config the head declares', () => {
    when('[t0] its patterns are read', () => {
      then(
        'the config has exactly the 9 patterns fast_is_forbid_clean covers',
        () => {
          const text = fs.readFileSync(
            path.join(HOOKS_DIR, 'syntax.suspicious.jsonc'),
            'utf-8',
          );
          const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, '')) as {
            patterns: { match: string; type: string }[];
          };
          expect(
            config.patterns.map(
              (pattern) => `${pattern.type} ${pattern.match}`,
            ),
          ).toEqual([
            'unquoted =(',
            'unquoted <(',
            'unquoted >(',
            `regex_word_start ['"]{2}`,
            `regex (^|[^[:alnum:]_])echo[[:space:]]+['"]-`,
            "unquoted $'",
            'executable $(',
            'executable `',
            'unquoted >',
          ]);
        },
      );
    });
  });

  given('[case3] a warm allowlist cache, then a settings edit', () => {
    // .note = the head trusts its cache only while it is newer than every layer file;
    //         a settings edit after the warm must reach the verdict, never the stale cache
    const scene = useBeforeAll(async () => {
      const tempDir = genTempDir({
        slug: 'check-permissions-head-invalidate',
        git: true,
      });
      const settingsPath = path.join(tempDir, '.claude', 'settings.json');
      fs.rmSync(path.join(tempDir, '.claude'), {
        recursive: true,
        force: true,
      });
      fs.rmSync(path.join(tempDir, '.agent'), { recursive: true, force: true });
      fs.mkdirSync(path.join(tempDir, '.claude'), { recursive: true });
      fs.writeFileSync(
        settingsPath,
        JSON.stringify({ permissions: { allow: ALLOW } }),
      );
      const { CLAUDE_CONFIG_DIR: _configDir, ...envRest } = process.env;
      const env = {
        ...envRest,
        HOME: path.join(tempDir, 'home'),
        MECHANIC_HOOK_FAST_HEAD: 'on',
      };
      // one hook run on `git status`; each starts with no nudge record, so no run reads as a retry
      const runOne = (): HookRun => {
        fs.rmSync(
          path.join(tempDir, '.claude', 'permission.nudges.local.json'),
          {
            force: true,
          },
        );
        const result = spawnSync('bash', [HOOK], {
          cwd: tempDir,
          input: asPayload({ command: 'git status' }),
          encoding: 'utf-8',
          env,
        });
        return {
          code: result.status ?? 1,
          stdout: result.stdout ?? '',
          stderr: result.stderr ?? '',
        };
      };
      const cold = runOne();
      const warm = runOne();
      // drop the allow, and date the edit past the cache, as a later write would land
      fs.writeFileSync(
        settingsPath,
        JSON.stringify({
          permissions: {
            allow: ALLOW.filter((rule) => rule !== 'Bash(git status)'),
          },
        }),
      );
      const later = new Date(Date.now() + 60_000);
      fs.utimesSync(settingsPath, later, later);
      const edited = runOne();
      return { cold, warm, edited };
    });

    when('[t0] the hook runs cold, warm, then after the settings edit', () => {
      then('the cold and warm runs allow `git status`', () => {
        expect(scene.cold.code).toEqual(0);
        expect(scene.warm.code).toEqual(0);
      });

      then(
        'the run after the edit blocks it: the cache was not trusted',
        () => {
          expect(scene.edited.code).toEqual(2);
          expect(scene.edited.stderr).toContain('git status');
        },
      );
    });
  });

  given('[case4] the three absorbed hooks the head mirrors by hand', () => {
    // .note = fast_is_forbid_clean restates the refusal of each of these three in a cheap test;
    //         a pin per file means a hook edit cannot land while the head's twin goes stale.
    //         on red: confirm fast_is_forbid_clean still covers each refusal, then re-pin
    when('[t0] each file is hashed', () => {
      then(
        'each file still has the content fast_is_forbid_clean was checked against',
        () => {
          const pinOf = (name: string): string =>
            createHash('sha256')
              .update(fs.readFileSync(path.join(HOOKS_DIR, name)))
              .digest('hex');
          expect({
            'pretooluse.forbid-stderr-redirect.sh': pinOf(
              'pretooluse.forbid-stderr-redirect.sh',
            ),
            'pretooluse.forbid-test-background.sh': pinOf(
              'pretooluse.forbid-test-background.sh',
            ),
            'pretooluse.forbid-sedreplace-special-chars.sh': pinOf(
              'pretooluse.forbid-sedreplace-special-chars.sh',
            ),
          }).toEqual({
            'pretooluse.forbid-stderr-redirect.sh':
              'f54bca2348d3ce06e15f4ad3799e6def2cea2d0c00ee0ed1ec50e3cf3598e7a2',
            'pretooluse.forbid-test-background.sh':
              '182efc5d3dd102805ab9de4c24d15b31db1c569c924cbe66cba1b7cbe19381ab',
            'pretooluse.forbid-sedreplace-special-chars.sh':
              '8083a2e961c5ad254e6c1bfabfe6a6834d251ab0d16677591f66e241f2abc4db',
          });
        },
      );
    });
  });

  given('[case5] a role install whose absorbed chain lib is absent', () => {
    const scene = useBeforeAll(async () => {
      // a copy of the hook dir with every shell file but the chain lib, as a partial install leaves it
      const hooksDir = genTempDir({ slug: 'check-permissions-head-nochain' });
      fs.readdirSync(HOOKS_DIR)
        .filter((name) => name.endsWith('.sh'))
        .filter((name) => name !== '_absorbed.chain.lib.sh')
        .forEach((name) =>
          fs.copyFileSync(
            path.join(HOOKS_DIR, name),
            path.join(hooksDir, name),
          ),
        );
      const repoDir = genTempDir({
        slug: 'check-permissions-head-nochain-repo',
        git: true,
      });
      fs.mkdirSync(path.join(repoDir, '.claude'), { recursive: true });
      fs.writeFileSync(
        path.join(repoDir, '.claude', 'settings.json'),
        JSON.stringify({ permissions: { allow: ALLOW } }),
      );
      return { hooksDir, repoDir };
    });

    when('[t0] a doubt-shaped command reaches the chain', () => {
      const res = useBeforeAll(async () => {
        const { CLAUDE_CONFIG_DIR: _configDir, ...envRest } = process.env;
        const result = spawnSync(
          'bash',
          [path.join(scene.hooksDir, 'pretooluse.check-permissions.sh')],
          {
            cwd: scene.repoDir,
            input: asPayload({ command: 'echo $(ls)' }),
            encoding: 'utf-8', // node api param name
            env: { ...envRest, HOME: path.join(scene.repoDir, 'home') },
          },
        );
        return {
          code: result.status ?? 1,
          stdout: result.stdout ?? '',
          stderr: result.stderr ?? '',
        };
      });

      then('it exits 2: the command stays blocked', () => {
        expect(res.code).toEqual(2);
      });

      then('it names the absent lib and the reinstall, on both streams', () => {
        expect(res.stdout).toContain('check-permissions could not load');
        expect(res.stdout).toContain('reinstall the mechanic role');
        expect(res.stderr).toEqual(res.stdout);
      });

      then('the render matches snapshot', () => {
        expect(
          res.stdout.split(scene.hooksDir).join('<hooks>'),
        ).toMatchSnapshot();
      });
    });
  });
});

import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import type { HookRun } from '@src/.test/asDispatched';

/**
 * .what = parity of forbid-planmode with its fast head on and off
 * .why  = the head names the EnterPlanMode block with no jq fork; a parity miss would admit
 *         plan mode or block another tool. each payload runs with the head off (jq reads the
 *         tool name, as before) and on; exit, stdout, and stderr must match byte for byte
 * .note = the two inputs the head reads apart from jq are named in [case2], each asserted as it is:
 *         a nested key the matcher never sends, and a host with no jq, where the jq read blocks
 */
const HOOK = path.join(__dirname, 'pretooluse.forbid-planmode.sh');

const CASES: { title: string; stdin: string }[] = [
  {
    title: 'an EnterPlanMode call',
    stdin: JSON.stringify({
      session_id: 's1',
      hook_event_name: 'PreToolUse',
      tool_name: 'EnterPlanMode',
      tool_input: {},
    }),
  },
  {
    title: 'an EnterPlanMode call with the end newline claude code may add',
    stdin: `${JSON.stringify({ tool_name: 'EnterPlanMode', tool_input: {} })}\n`,
  },
  {
    title: 'an EnterPlanMode call in spaced json',
    stdin: '{ "tool_name": "EnterPlanMode", "tool_input": {} }',
  },
  {
    title: 'another tool',
    stdin: JSON.stringify({
      tool_name: 'Read',
      tool_input: { file_path: 'x' },
    }),
  },
  { title: 'invalid json', stdin: '{"tool_name":' },
  { title: 'newlines alone', stdin: '\n\n' },
  { title: 'empty stdin', stdin: '' },
];

describe('pretooluse.forbid-planmode.sh · fast head', () => {
  const scene = useBeforeAll(async () => {
    const tempDir = genTempDir({ slug: 'forbid-planmode-head' });
    const runOne = (input: { stdin: string; head: 'on' | 'off' }): HookRun => {
      const result = spawnSync('bash', [HOOK], {
        cwd: tempDir,
        input: input.stdin,
        encoding: 'utf-8',
        env: { ...process.env, MECHANIC_HOOK_FAST_HEAD: input.head },
      });
      return {
        code: result.status ?? 1,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    };
    return { runOne };
  });

  given('[case1] each payload, with the head off and on', () => {
    CASES.map((thisCase, index) =>
      when(`[t${index}] ${thisCase.title}`, () => {
        const result = useBeforeAll(async () => ({
          prior: scene.runOne({ stdin: thisCase.stdin, head: 'off' }),
          head: scene.runOne({ stdin: thisCase.stdin, head: 'on' }),
        }));
        then('the head gives the prior verdict byte for byte', () => {
          expect(result.head).toEqual(result.prior);
        });
      }),
    );
  });

  given('[case2] the two inputs the head reads apart from jq', () => {
    when(
      '[t0] another tool whose tool_input nests the EnterPlanMode text',
      () => {
        const result = useBeforeAll(async () => {
          const stdin =
            '{"tool_name":"Read","tool_input":{"meta":{"tool_name":"EnterPlanMode"}}}';
          return {
            prior: scene.runOne({ stdin, head: 'off' }),
            head: scene.runOne({ stdin, head: 'on' }),
          };
        });
        then('jq reads the top-level tool name and permits it', () => {
          expect(result.prior).toEqual({ code: 0, stdout: '', stderr: '' });
        });
        then('the head blocks it; the matcher never sends it', () => {
          expect(result.head.code).toEqual(2);
          expect(result.head.stderr).toContain('EnterPlanMode is forbidden');
        });
      },
    );

    // with no jq, the jq read fails; the hook blocks on that fault, never on an empty name
    when('[t1] an EnterPlanMode call on a host with no jq', () => {
      const result = useBeforeAll(async () => {
        const bash = spawnSync('bash', ['-c', 'command -v bash'], {
          encoding: 'utf-8',
        }).stdout.trim();
        const emptyBin = path.join(
          genTempDir({ slug: 'planmode-nojq' }),
          'bin',
        );
        fs.mkdirSync(emptyBin, { recursive: true });
        const stdin = JSON.stringify({
          tool_name: 'EnterPlanMode',
          tool_input: {},
        });
        const runIn = (run: { head: 'on' | 'off' }) =>
          spawnSync(bash, [HOOK], {
            input: stdin,
            encoding: 'utf-8',
            env: { PATH: emptyBin, MECHANIC_HOOK_FAST_HEAD: run.head },
          });
        const prior = runIn({ head: 'off' });
        const head = runIn({ head: 'on' });
        return {
          prior: { code: prior.status, stderr: prior.stderr },
          head: { code: head.status, stderr: head.stderr },
        };
      });
      then(
        'the jq read blocks it as a malfunction, never a silent permit',
        () => {
          expect(result.prior.code).toEqual(2);
          expect(result.prior.stderr).toContain(
            '💥 MalfunctionError: pretooluse.forbid-planmode.sh could not read the tool name with jq',
          );
        },
      );
      then('the jq fault render matches snapshot', () => {
        expect(
          result.prior.stderr
            .split(HOOK)
            .join('<hook>')
            .replace(/line \d+:/g, 'line <n>:'),
        ).toMatchSnapshot();
      });
      then('the head blocks it, as on any host with jq', () => {
        expect(result.head.code).toEqual(2);
        expect(result.head.stderr).toContain('EnterPlanMode is forbidden');
      });
    });
  });
});

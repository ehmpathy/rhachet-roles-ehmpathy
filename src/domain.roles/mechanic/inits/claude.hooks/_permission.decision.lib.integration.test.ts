import { spawnSync } from 'child_process';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { given, then, when } from 'test-fns';

/**
 * .what = the decision builder of _permission.decision.lib.sh, proven with hostile values
 * .why  = claude code parses the decision as json; a value that breaks it voids the decision,
 *         and the request falls through to a human. each value must round-trip, unaltered
 */
const LIB = path.join(__dirname, '_permission.decision.lib.sh');

/**
 * .what = source the lib, emit one decision from the given named args, return stdout
 */
const runEmit = (input: { args: string[] }): string => {
  const result = spawnSync(
    'bash',
    [
      '-c',
      `set -euo pipefail; source ${JSON.stringify(LIB)}; emit_permission_decision "$@"`,
      'emit',
      ...input.args,
    ],
    { encoding: 'utf-8' },
  );
  if (result.status !== 0)
    throw new MalfunctionError('fixture: the decision emit failed', {
      exit: result.status,
      stderr: result.stderr,
      hint: 'source the lib by hand and run emit_permission_decision with bash -x',
    });
  return result.stdout;
};

const HOSTILE_VALUES = [
  { name: 'a double quote', value: 'the "reef" is closed' },
  { name: 'a backslash', value: 'tide\\pool \\n is no newline' },
  { name: 'a newline, return, and tab', value: 'wave\none\rtwo\tthree' },
  { name: 'a bare control char', value: 'shell\u0001crab' },
  { name: 'an emoji and plain words', value: '🐢 sea turtle surf' },
];

describe('_permission.decision.lib.sh', () => {
  given('[case1] a deny with a message and interrupt', () => {
    HOSTILE_VALUES.forEach((hostile, index) => {
      when(`[t${index}] the message contains ${hostile.name}`, () => {
        then('the line parses as json and the message is unaltered', () => {
          const stdout = runEmit({
            args: [
              'behavior=deny',
              `message=${hostile.value}`,
              'interrupt=false',
            ],
          });
          expect(stdout.endsWith('\n')).toEqual(true);
          expect(stdout.trim().split('\n')).toHaveLength(1);
          expect(JSON.parse(stdout)).toEqual({
            hookSpecificOutput: {
              hookEventName: 'PermissionRequest',
              decision: {
                behavior: 'deny',
                message: hostile.value,
                interrupt: false,
              },
            },
          });
        });
      });
    });
  });

  given('[case2] an allow with a reason', () => {
    HOSTILE_VALUES.forEach((hostile, index) => {
      when(`[t${index}] the reason contains ${hostile.name}`, () => {
        then('the line parses as json and the reason is unaltered', () => {
          const stdout = runEmit({
            args: ['behavior=allow', `reason=${hostile.value}`],
          });
          expect(JSON.parse(stdout)).toEqual({
            hookSpecificOutput: {
              hookEventName: 'PermissionRequest',
              decision: { behavior: 'allow' },
              reasoning: hostile.value,
            },
          });
        });
      });
    });
  });
});

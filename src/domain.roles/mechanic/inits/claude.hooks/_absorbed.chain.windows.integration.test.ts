import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { given, then, when } from 'test-fns';

import { ROLE_MECHANIC } from '../../getMechanicRole';

/**
 * .what = each merged hook's chain bounds sit inside its registered window, with room to spare
 * .why  = the bounds are shell constants and the window lives in the role registry; no other
 *         code ties them. a window cut below a bound lets the harness kill the chain, and
 *         claude code reads a killed PreToolUse hook as a permit: every merged gate goes inert
 */
const HOOKS_DIR = __dirname;

// the seconds the chain needs past its end-by to merge, render, and exit
const MERGE_MARGIN_SECONDS = 2;

const MERGED_HOOKS = [
  'pretooluse.check-permissions',
  'pretooluse.forbid-on-write',
];

/**
 * .what = the seconds of a registry window, in either iso duration form ('PT30S' or { seconds: 30 })
 */
const asSecondsOfIsoDuration = (input: {
  duration: string | { minutes?: number; seconds?: number };
}): number => {
  if (typeof input.duration !== 'string')
    return (input.duration.minutes ?? 0) * 60 + (input.duration.seconds ?? 0);
  const found = /^PT(\d+)S$/.exec(input.duration);
  if (!found)
    throw new MalfunctionError('registry window is no whole-second duration', {
      duration: input.duration,
      hint: 'declare the hook timeout as PT<n>S in getMechanicRole.ts',
    });
  return Number(found[1]);
};

/**
 * .what = a whole-second constant a hook declares, as `NAME=<n>` on a line of its own
 */
const getDeclaredSecondsOfHook = (input: {
  hook: string;
  name: string;
}): number => {
  const body = fs.readFileSync(
    path.join(HOOKS_DIR, `${input.hook}.sh`),
    'utf-8',
  );
  const found = new RegExp(`^\\s*${input.name}=(\\d+)\\s*$`, 'm').exec(body);
  if (!found)
    throw new MalfunctionError('hook declares no such constant', {
      hook: input.hook,
      name: input.name,
      hint: `set ${input.name}=<n> in ${input.hook}.sh`,
    });
  return Number(found[1]);
};

/**
 * .what = the window the role registers for a hook, in seconds
 */
const getRegisteredWindowOfHook = (input: { hook: string }): number => {
  const registered = (ROLE_MECHANIC.hooks?.onBrain?.onTool ?? []).find(
    (entry) => entry.command.endsWith(`/${input.hook}.sh`),
  );
  if (!registered?.timeout)
    throw new MalfunctionError('merged hook is not registered with a timeout', {
      hook: input.hook,
      hint: 'register the hook in getMechanicRole.ts onTool with a timeout',
    });
  return asSecondsOfIsoDuration({ duration: registered.timeout });
};

describe('_absorbed.chain windows', () => {
  given('[case1] every merged hook of the mechanic role', () => {
    for (const [index, hook] of MERGED_HOOKS.entries()) {
      when(`[t${index}] ${hook} is read beside its registry entry`, () => {
        then('its begin-by sits before its end-by', () => {
          const beginBy = getDeclaredSecondsOfHook({
            hook,
            name: 'ABSORBED_CHAIN_DEADLINE',
          });
          const endBy = getDeclaredSecondsOfHook({
            hook,
            name: 'ABSORBED_CHAIN_END_BY',
          });
          expect(beginBy).toBeLessThan(endBy);
        });
        then(
          `its end-by plus ${MERGE_MARGIN_SECONDS}s fits inside its registered window`,
          () => {
            const endBy = getDeclaredSecondsOfHook({
              hook,
              name: 'ABSORBED_CHAIN_END_BY',
            });
            const window = getRegisteredWindowOfHook({ hook });
            expect(endBy + MERGE_MARGIN_SECONDS).toBeLessThanOrEqual(window);
          },
        );
      });
    }
  });

  given('[case2] the check-permissions body, run last in its chain', () => {
    const hook = 'pretooluse.check-permissions';
    when('[t0] its window and phase deadlines are read', () => {
      then('its declared window equals the registered window', () => {
        expect(
          getDeclaredSecondsOfHook({ hook, name: 'HOOK_WINDOW_SECONDS' }),
        ).toEqual(getRegisteredWindowOfHook({ hook }));
      });
      then('each phase deadline ends before the chain stops the body', () => {
        const endBy = getDeclaredSecondsOfHook({
          hook,
          name: 'ABSORBED_CHAIN_END_BY',
        });
        for (const name of ['ALLOW_DEADLINE', 'RANK_DEADLINE', 'LOCK_DEADLINE'])
          expect(getDeclaredSecondsOfHook({ hook, name })).toBeLessThan(endBy);
      });
    });
  });
});

import * as fs from 'fs';
import * as path from 'path';
import { given, then, useBeforeAll, when } from 'test-fns';
import { parse } from 'yaml';

import { ROLE_MECHANIC } from './getMechanicRole';

/**
 * .what = clamps the shape of the mechanic mech.yml against the rhachet#858 contract
 * .why  = the dispatcher of #858 reads this file; until it ships, no tool here parses it,
 *         so a drift (a line for a hook the role no longer declares, a gate that lost its
 *         safety mark, a key the parser refuses) would land silent. this suite is the reader
 * .note = the key and event words below mirror rhachet's asMechFileOfYamlText; a change
 *         there owes a change here
 */
describe('mech.yml', () => {
  const mechPath = path.join(__dirname, 'mech.yml');

  const KEYS_ROOT = ['breach', 'hook', 'cron', 'daemon', 'skill'];
  const KEYS_LINE = [
    'on',
    'when',
    'run',
    'timeout',
    'cost',
    'cost.toke',
    'delegate',
    'breach',
    'status',
    'why',
    'replaces',
    'safety',
    'drop',
    'fits',
    'deny',
    'front',
    'in',
    'unit',
    'timer',
  ];
  const EVENTS_RHACHET = ['onBoot', 'onTool', 'onTalk', 'onStop'] as const;
  const EVENTS_BRAIN = [
    'SessionStart',
    'PreCompact',
    'PostCompact',
    'PreToolUse',
    'PostToolUse',
    'Stop',
    'SubagentStop',
    'UserPromptSubmit',
    'PermissionRequest',
  ];

  // the boot source a mech line names, per the brain event an onBoot filter names today
  // .why = rhachet's onBoot filter carries the brain event (`PostCompact`); a mech line keys
  //        on the generic boot source that event stands for (`compact`), never the brain word
  const BOOT_SOURCE_OF_BRAIN_EVENT: Record<string, string> = {
    PostCompact: 'compact',
  };

  /**
   * .what = the matcher a mech line restates for a declared hook
   * .why  = an onBoot filter names a brain event; its mech line names the boot source instead
   */
  const asMechMatcher = (input: {
    event: string;
    what: string | null;
  }): string | null => {
    if (input.what === null) return null;
    if (input.event !== 'onBoot') return input.what;
    return BOOT_SOURCE_OF_BRAIN_EVENT[input.what] ?? input.what;
  };

  // the declared hooks, one entry per hook, in the shape a mech line restates
  const hooksDeclared = EVENTS_RHACHET.flatMap((event) =>
    (ROLE_MECHANIC.hooks?.onBrain?.[event] ?? []).map((hook) => ({
      event,
      run: hook.command,
      matcher: asMechMatcher({ event, what: hook.filter?.what ?? null }),
      when: hook.filter?.when === 'after' ? 'after' : null,
      timeoutSeconds: Number(/^PT(\d+)S$/.exec(String(hook.timeout))?.[1]),
    })),
  );

  given('[case1] the mechanic mech.yml', () => {
    // the act: read and parse the file, then restate each line in the shape a declared hook takes
    const scene = useBeforeAll(async () => {
      // .note = yaml parse returns unknown; the cast reads the file as nested records, and each
      //         assertion below reads its keys apart, so a shape drift shows as a red key list
      const mech = parse(fs.readFileSync(mechPath, 'utf-8')) as Record<
        string,
        Record<string, Record<string, unknown>>
      >;
      const lines = Object.entries(mech.hook ?? {});
      const hooksOfLines = lines.map(([, line]) => {
        const [event, matcher] = String(line.on).split(' ');
        return {
          event,
          run: line.run,
          matcher: matcher ?? null,
          when: line.when ?? null,
          timeoutSeconds: line.timeout,
        };
      });
      return { mech, lines, hooksOfLines };
    });

    when('[t0] its keys are read', () => {
      then(
        'the root names only the sections and caps the contract admits',
        () => {
          const rootUnknown = Object.keys(scene.mech).filter(
            (key) => !KEYS_ROOT.includes(key) && !key.startsWith('max.'),
          );
          expect(rootUnknown).toEqual([]);
        },
      );

      then('the file has a hook section with at least one line', () => {
        expect(scene.lines.length).toBeGreaterThan(0);
      });

      then(
        'every timeout, declared and restated, is a whole number of seconds',
        () => {
          // a NaN equals a NaN under toEqual, so a malformed timeout on both sides would compare clean
          const timeoutsMalformed = [...hooksDeclared, ...scene.hooksOfLines]
            .filter((hook) => !Number.isInteger(hook.timeoutSeconds))
            .map((hook) => `${hook.event} ${hook.run}`);
          expect(timeoutsMalformed).toEqual([]);
        },
      );

      then('each line names only the keys the contract admits', () => {
        const keysUnknown = scene.lines.flatMap(([name, line]) =>
          Object.keys(line)
            .filter((key) => !KEYS_LINE.includes(key))
            .map((key) => `${name}.${key}`),
        );
        expect(keysUnknown).toEqual([]);
      });

      then(
        'each `on:` names a rhachet event word, never a claude event',
        () => {
          const eventsUnknown = scene.hooksOfLines
            .map((hook) => hook.event)
            .filter(
              (event) =>
                !EVENTS_RHACHET.includes(
                  event as (typeof EVENTS_RHACHET)[number],
                ),
            );
          expect(eventsUnknown).toEqual([]);
        },
      );

      then('no `on:` filter names a brain event, such as PostCompact', () => {
        const filtersOfBrain = scene.lines
          .filter(([, line]) =>
            String(line.on)
              .split(' ')
              .slice(1)
              .join(' ')
              .split('|')
              .some((part) => EVENTS_BRAIN.includes(part)),
          )
          .map(([name, line]) => `${name}: ${String(line.on)}`);
        expect(filtersOfBrain).toEqual([]);
      });
    });

    when('[t1] its lines are compared with the declared hooks', () => {
      then(
        'there is exactly one line per declared hook, each the same moment and file',
        () => {
          const asKey = (hook: { event: unknown; run: unknown }) =>
            `${hook.event} ${hook.run}`;
          expect(scene.hooksOfLines.map(asKey).sort()).toEqual(
            hooksDeclared.map(asKey).sort(),
          );
          expect(scene.hooksOfLines).toHaveLength(hooksDeclared.length);
        },
      );

      then('each line restates its hook matcher, moment, and timeout', () => {
        const byRun = new Map(hooksDeclared.map((hook) => [hook.run, hook]));
        scene.hooksOfLines.forEach((hook) =>
          expect(hook).toEqual(byRun.get(String(hook.run))),
        );
      });
    });

    when('[t2] its effect on a dispatcher is read', () => {
      then(
        'it is inert: no line drops, replaces, denies, or declares a cost bound',
        () => {
          const lever = scene.lines
            .filter(
              ([, line]) =>
                line.drop !== undefined ||
                line.replaces !== undefined ||
                line.deny !== undefined ||
                line.fits !== undefined ||
                line.front !== undefined ||
                line.cost !== undefined ||
                line.delegate !== undefined,
            )
            .map(([name]) => name);
          expect(lever).toEqual([]);
        },
      );

      then(
        'every tool gate is marked safety, so a quarantine marker never skips it',
        () => {
          const gatesUnmarked = scene.lines
            .filter(([, line]) => String(line.on).startsWith('onTool'))
            .filter(([, line]) => line.safety !== true)
            .map(([name]) => name);
          expect(gatesUnmarked).toEqual([]);
        },
      );

      then(
        'no boot, talk, or stop line is marked safety; each may be skipped',
        () => {
          const markedOffGate = scene.lines
            .filter(([, line]) => !String(line.on).startsWith('onTool'))
            .filter(([, line]) => line.safety === true)
            .map(([name]) => name);
          expect(markedOffGate).toEqual([]);
        },
      );

      then('each line says why it exists', () => {
        const whyAbsent = scene.lines
          .filter(([, line]) => !String(line.why ?? '').trim())
          .map(([name]) => name);
        expect(whyAbsent).toEqual([]);
      });
    });

    when('[t3] the build is read', () => {
      then('the dist build copies mech.yml beside boot.yml', () => {
        const pkg = JSON.parse(
          fs.readFileSync(
            path.join(__dirname, '../../../package.json'),
            'utf-8',
          ),
        );
        expect(pkg.scripts['build:complete:dist']).toContain(
          "--include='**/mech.yml'",
        );
      });
    });
  });
});

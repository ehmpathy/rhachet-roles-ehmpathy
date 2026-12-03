import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import {
  setStoneAsApproved,
  stepRouteDrive,
  stepRouteStoneSet,
} from 'rhachet-roles-bhrain/sdk/route';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

const SKILL_PATH = path.join(__dirname, 'declapract.upgrade.sh');
const TEMPLATES_DIR = path.join(__dirname, 'declapract.upgrade', 'templates');
const REPO_OF_THIS_SKILL = path.join(__dirname, '..', '..', '..', '..');
const ROUTE_SLUG = '.route/v2026_01_01.declapract.upgrade';
const STONE_MARKERS = '3.0.address.review.markers';
const STONE_BACKSTOP = '3.4.reflect.cicd.defects';

const MARKED_FILE_WITH_MARKER = [
  'export const getQuote = () => {',
  '  // @declapract:review: Stage.DEVELOPMENT is axis-ambiguous — pick by hand, then delete this marker',
  "  return { stage: 'dev' };",
  '};',
  '',
].join('\n');
const MARKED_FILE_FIXED = [
  'export const getQuote = () => {',
  "  return { stage: 'prep' };",
  '};',
  '',
].join('\n');

/**
 * .what = write a file, with its parent dirs
 */
const writeFile = (input: { filePath: string; content: string }): void => {
  fs.mkdirSync(path.dirname(input.filePath), { recursive: true });
  fs.writeFileSync(input.filePath, input.content);
};

/**
 * .what = write an executable bash file, with its parent dirs
 */
const writeExecutable = (input: {
  filePath: string;
  lines: string[];
}): void => {
  writeFile({
    filePath: input.filePath,
    content: `${input.lines.join('\n')}\n`,
  });
  fs.chmodSync(input.filePath, 0o755);
};

/**
 * .what = write a stone's yield, the artifact bhrain requires before passage
 */
const writeYield = (input: { routeDir: string; stone: string }): void =>
  writeFile({
    filePath: path.join(input.routeDir, `${input.stone}.yield.md`),
    content: `# ${input.stone}\n\ndone in this test route.\n`,
  });

/**
 * .what = the context bhrain's route sdk needs, for guards with no peer review
 * .why = a judge or self-review guard never builds the review brain;
 *        a call to it here would mean the guard grew a peer lane, so it fails loud
 */
const asRouteContext = () => ({
  cliEmit: { onGuardProgress: () => {} },
  getReviewBrain: async () => {
    throw new Error('no review brain in this test: the guard grew a peer lane');
  },
  isTTY: false,
});

/**
 * .what = mask a temp repo path and judge durations out of a bhrain emit
 * .why = a stable snapshot; both vary per run
 */
const asEmitMasked = (input: { emit: string; repoDir: string }): string =>
  input.emit
    .replaceAll(fs.realpathSync(input.repoDir), '<tempdir>')
    .replaceAll(input.repoDir, '<tempdir>')
    .replace(
      /\.temp\/genTempDir\.symlink\/\S+?\/\.route\//g,
      '<tempdir>/.route/',
    )
    .replace(/finished \d+(\.\d+)?s/g, 'finished <n>s')
    .replace(/[ \t]+$/gm, '');

/**
 * .what = the template stone names in sort order, minus the markers stone
 * .why = the route as it stood before the markers stone shipped
 */
const getAllStoneNamesBeforeMarkers = (): string[] => {
  const names: string[] = [];
  for (const file of fs.readdirSync(TEMPLATES_DIR).sort()) {
    if (!file.endsWith('.stone')) continue;
    const name = file.replace(/\.stone$/, '');
    if (name === STONE_MARKERS) continue;
    names.push(name);
  }
  return names;
};

/**
 * .what = a temp repo with one marker left in source, whose guards reach this skill
 * .why = `$rhx` in a guard expands to <repo>/node_modules/.bin/rhx; a shim there
 *        sends `declapract.upgrade` to this skill, and every other call (e.g. the
 *        `approved?` judge) to this repo's real rhx, run from this repo so it finds
 *        the bhrain role; guard paths are absolute, so the cwd does not change the read
 */
const genRepoWithMarker = (): {
  repoDir: string;
  routeDir: string;
  markedFile: string;
} => {
  const repoDir = genTempDir({ slug: 'declapract-upgrade-guard', git: true });
  const routeDir = path.join(repoDir, ROUTE_SLUG);
  const markedFile = path.join(repoDir, 'src', 'logic', 'getQuote.ts');

  writeFile({
    filePath: path.join(repoDir, 'declapract.use.yml'),
    content: 'declared:\n  - package: declapract-typescript-ehmpathy\n',
  });
  writeFile({
    filePath: path.join(repoDir, '.gitignore'),
    content: 'node_modules\n',
  });
  writeFile({ filePath: markedFile, content: MARKED_FILE_WITH_MARKER });
  writeExecutable({
    filePath: path.join(repoDir, 'node_modules', '.bin', 'rhx'),
    lines: [
      '#!/usr/bin/env bash',
      'if [[ "$1" == "declapract.upgrade" ]]; then',
      '  shift',
      `  exec bash "${SKILL_PATH}" "$@"`,
      'fi',
      `cd "${REPO_OF_THIS_SKILL}" || exit 1`,
      `exec "${REPO_OF_THIS_SKILL}/node_modules/.bin/rhx" "$@"`,
    ],
  });
  fs.mkdirSync(routeDir, { recursive: true });
  return { repoDir, routeDir, markedFile };
};

/**
 * .what = copy stones into the route, each with a yield, and pass each via bhrain
 */
const setStonesAsPassed = async (input: {
  routeDir: string;
  stones: string[];
}): Promise<void> => {
  for (const stone of input.stones) {
    fs.copyFileSync(
      path.join(TEMPLATES_DIR, `${stone}.stone`),
      path.join(input.routeDir, `${stone}.stone`),
    );
    writeYield({ routeDir: input.routeDir, stone });
  }
  for (const stone of input.stones) {
    const result = await stepRouteStoneSet(
      { stone, route: input.routeDir, as: 'passed' },
      asRouteContext(),
    );
    if (!result.passed)
      throw new Error(
        `setup: stone ${stone} did not pass: ${result.emit?.stdout}`,
      );
  }
};

/**
 * .what = a temp repo with a finished upgrade route from before the markers stone
 * .why = the route #439 rode: every stone passed, a marker left in source
 */
const genRepoWithFinishedRoute = async () => {
  const scene = genRepoWithMarker();
  await setStonesAsPassed({
    routeDir: scene.routeDir,
    stones: getAllStoneNamesBeforeMarkers(),
  });
  return scene;
};

/**
 * .what = a temp repo whose route sits at the 3.4 backstop, with the real 3.4 guard
 * .why = a repair at 3.1–3.3 re-left a marker after 3.0 passed; 3.4 must catch it
 */
const genRepoAtBackstop = async () => {
  const scene = genRepoWithMarker();
  const stonesBeforeBackstop = [
    STONE_MARKERS,
    ...getAllStoneNamesBeforeMarkers(),
  ]
    .sort()
    .filter((stone) => stone < STONE_BACKSTOP);
  await setStonesAsPassed({
    routeDir: scene.routeDir,
    stones: stonesBeforeBackstop,
  });
  for (const ext of ['stone', 'guard']) {
    fs.copyFileSync(
      path.join(TEMPLATES_DIR, `${STONE_BACKSTOP}.${ext}`),
      path.join(scene.routeDir, `${STONE_BACKSTOP}.${ext}`),
    );
  }
  writeYield({ routeDir: scene.routeDir, stone: STONE_BACKSTOP });
  return scene;
};

/**
 * .what = run init on a branch whose bind names the given route
 * .why = only the bind read is faked; the refresh itself is real
 *
 * .mock = `rhx route.bind.get`
 * .why = a bind read names the route of this test's temp repo; a real bind would name this repo's own route
 * .real = declapract.upgrade.integration.test.ts case27 runs the real bind read; every drive and passage here runs the real bhrain engine
 */
const runInitBoundTo = (input: { repoDir: string; route: string }) => {
  const binDir = genTempDir({ slug: 'declapract-guard-fake-bind' });
  writeExecutable({
    filePath: path.join(binDir, 'rhx'),
    lines: [
      '#!/usr/bin/env bash',
      'if [[ "$1" == "route.bind.get" ]]; then',
      `  echo "bound to: ${input.route}"`,
      '  exit 0',
      'fi',
      'echo "unexpected rhx call in test: $*" >&2',
      'exit 1',
    ],
  });
  return spawnSync('bash', [SKILL_PATH, 'init'], {
    cwd: input.repoDir,
    encoding: 'utf-8',
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      SKIP_PNPM_CHECK: '1',
    },
  });
};

/**
 * .what = drive a stone to its judges: answer each self review, then pass
 * .why = the self reviews gate before the judges run; a real driver answers them
 *        the same way, so the judges' verdict is what decides passage
 */
const passStoneThroughGuard = async (input: {
  routeDir: string;
  stone: string;
}): Promise<{ passed: boolean | undefined; emitLast: string }> => {
  writeYield({ routeDir: input.routeDir, stone: input.stone });

  // pass, and answer each self review the guard asks for, until the judges decide
  for (let round = 0; round < 6; round += 1) {
    const result = await stepRouteStoneSet(
      { stone: input.stone, route: input.routeDir, as: 'passed' },
      asRouteContext(),
    );
    const text = `${result.emit?.stdout ?? ''}\n${result.emit?.stderr ?? ''}`;
    const slugAsked = text.match(/--as promised --that ([a-z0-9-]+)/)?.[1];
    if (!slugAsked) return { passed: result.passed, emitLast: text };

    // the guard names where it reads the answer; write it there
    const answerPath = text.match(/--into (\S+\.md)/)?.[1];
    if (!answerPath)
      throw new Error(`self review asked with no --into path:\n${text}`);
    writeFile({
      filePath: answerPath,
      content: `# ${slugAsked}\n\nthis test route has no disposition entries; the judges decide.\n`,
    });

    // the self-review guard asks for patience on a prompt promise; a driver re-promises
    let promised = false;
    for (let attempt = 0; attempt < 3 && !promised; attempt += 1) {
      const promise = await stepRouteStoneSet(
        {
          stone: input.stone,
          route: input.routeDir,
          as: 'promised',
          that: slugAsked,
          into: answerPath,
        },
        asRouteContext(),
      );
      promised = promise.promised === true;
    }
    if (!promised)
      throw new Error(
        `self review ${slugAsked} was not promised after 3 attempts (round ${round})`,
      );
  }
  throw new Error(`stone ${input.stone} never reached its judges`);
};

describe('declapract.upgrade guard, as bhrain drives it', () => {
  given(
    '[case1] a finished upgrade route from before the markers stone, with a marker left',
    () => {
      const scene = useBeforeAll(async () => genRepoWithFinishedRoute());

      afterAll(() => {
        fs.rmSync(scene.repoDir, { recursive: true, force: true });
      });

      when('[t0] the route is driven before refresh', () => {
        then(
          'bhrain names no markers stone: the defect #439 rode on',
          async () => {
            const result = await stepRouteDrive({ route: scene.routeDir });
            expect(result.emit?.stdout ?? '').not.toContain(STONE_MARKERS);
          },
        );
      });

      when('[t1] init refreshes the bound route in place', () => {
        then('the markers stone and its guard land in the route', () => {
          const result = runInitBoundTo({
            repoDir: scene.repoDir,
            route: ROUTE_SLUG,
          });
          expect(result.status).toEqual(0);
          expect(result.stdout).toContain(`${STONE_MARKERS}.stone`);
          expect(
            fs.existsSync(path.join(scene.routeDir, `${STONE_MARKERS}.guard`)),
          ).toBe(true);
        });

        then('bhrain reopens the drive at the markers stone', async () => {
          const result = await stepRouteDrive({ route: scene.routeDir });
          expect(result.emit?.stdout ?? '').toContain(
            `stone = ${STONE_MARKERS}`,
          );

          // the reopened drive a driver reads
          expect(
            asEmitMasked({
              emit: result.emit?.stdout ?? '',
              repoDir: scene.repoDir,
            }),
          ).toMatchSnapshot();
        });
      });

      when('[t2] the markers stone is passed while the marker stands', () => {
        then('bhrain refuses passage — red', async () => {
          const result = await passStoneThroughGuard({
            routeDir: scene.routeDir,
            stone: STONE_MARKERS,
          });
          expect(result.passed).not.toBe(true);
          expect(result.emitLast).toContain('passed: false');
          expect(result.emitLast).toContain(
            '1 @declapract:review marker stands',
          );

          // the refusal a driver reads at `--as passed`
          expect(
            asEmitMasked({ emit: result.emitLast, repoDir: scene.repoDir }),
          ).toMatchSnapshot();
        });
      });

      when('[t3] the marker is fixed and its line deleted', () => {
        then('bhrain lets the markers stone pass — green', async () => {
          writeFile({ filePath: scene.markedFile, content: MARKED_FILE_FIXED });
          const result = await passStoneThroughGuard({
            routeDir: scene.routeDir,
            stone: STONE_MARKERS,
          });
          expect(result.passed).toBe(true);

          // the passage a driver reads once the marker is fixed
          expect(
            asEmitMasked({ emit: result.emitLast, repoDir: scene.repoDir }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case3] a clean upgrade: the codemods left no marker at all', () => {
    const scene = useBeforeAll(async () => {
      const repo = genRepoWithMarker();
      writeFile({ filePath: repo.markedFile, content: MARKED_FILE_FIXED });
      await setStonesAsPassed({
        routeDir: repo.routeDir,
        stones: getAllStoneNamesBeforeMarkers().filter(
          (stone) => stone < STONE_MARKERS,
        ),
      });
      for (const ext of ['stone', 'guard']) {
        fs.copyFileSync(
          path.join(TEMPLATES_DIR, `${STONE_MARKERS}.${ext}`),
          path.join(repo.routeDir, `${STONE_MARKERS}.${ext}`),
        );
      }
      return repo;
    });

    afterAll(() => {
      fs.rmSync(scene.repoDir, { recursive: true, force: true });
    });

    when('[t0] the driver passes the markers stone', () => {
      then('bhrain lets it pass on the first judge run', async () => {
        const result = await passStoneThroughGuard({
          routeDir: scene.routeDir,
          stone: STONE_MARKERS,
        });
        expect(result.passed).toBe(true);

        // the passage a driver reads on a clean route
        expect(
          asEmitMasked({ emit: result.emitLast, repoDir: scene.repoDir }),
        ).toMatchSnapshot();
      });
    });
  });

  given(
    '[case2] a route at the 3.4 backstop, where a repair re-left a marker after 3.0 passed',
    () => {
      const scene = useBeforeAll(async () => genRepoAtBackstop());

      afterAll(() => {
        fs.rmSync(scene.repoDir, { recursive: true, force: true });
      });

      when('[t0] a human approves 3.4, and the driver passes it', () => {
        then('bhrain refuses passage on the marker — red', async () => {
          await setStoneAsApproved(
            { stone: STONE_BACKSTOP, route: scene.routeDir },
            { isTTY: true },
          );
          const result = await passStoneThroughGuard({
            routeDir: scene.routeDir,
            stone: STONE_BACKSTOP,
          });
          expect(result.passed).not.toBe(true);
          expect(result.emitLast).toContain(
            '1 @declapract:review marker stands',
          );

          // the backstop refusal a driver reads at `--as passed`
          expect(
            asEmitMasked({ emit: result.emitLast, repoDir: scene.repoDir }),
          ).toMatchSnapshot();
        });
      });

      when('[t1] the marker is fixed and its line deleted', () => {
        then('bhrain lets 3.4 pass — green', async () => {
          writeFile({ filePath: scene.markedFile, content: MARKED_FILE_FIXED });
          const result = await passStoneThroughGuard({
            routeDir: scene.routeDir,
            stone: STONE_BACKSTOP,
          });
          expect(result.passed).toBe(true);

          // the backstop passage a driver reads once the marker is fixed
          expect(
            asEmitMasked({ emit: result.emitLast, repoDir: scene.repoDir }),
          ).toMatchSnapshot();
        });
      });
    },
  );
});

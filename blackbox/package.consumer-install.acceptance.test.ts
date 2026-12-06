import { jest } from '@jest/globals';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as os from 'os';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { asLinkFailureMessage } from '@src/.test/asLinkFailureMessage';
import { asRegistryFaultError } from '@src/.test/asRegistryFaultError';
import { getOneRegistryFaultLine } from '@src/.test/getOneRegistryFaultLine';

/**
 * .what = acceptance: a fresh consumer installs the packed package and links the mechanic
 * .why = every other blackbox suite symlinks node_modules/rhachet-roles-ehmpathy to this
 *        repo, whose node_modules carries every devDependency — so a runtime import declared
 *        only for dev passes them all, then fails a real consumer with `Cannot find module`.
 *        this suite installs the packed tarball the way a consumer does, from the manifest alone
 *
 * .note = a scoped exception to rule.require.blackbox-via-selflink: that rule's `link:.` symlink
 *         hands the consumer this repo's whole devDependency closure, which is the blind spot
 *         this suite exists to cover. its subject is the manifest, so only a packed install reads it
 * .note = the consumer installs `rhachet` at this repo's own devDependency pin, never latest,
 *         so a new rhachet release cannot red this suite for a cause outside this manifest
 * .note = pnpm runs via npx at this repo's `packageManager` pin: the acceptance runner ships no
 *         pnpm, and pnpm's strict isolation is the stricter of the two managers a consumer uses
 */

/**
 * .what = the bound on one child process, in ms
 * .why = a cold registry install runs long; a hang must still end before the case bound
 */
const PROCESS_BOUND_MS = 240_000;

/**
 * .what = the bound on one jest hook or test, in ms
 * .why = the packed case runs two processes in one hook (npm pack, then the install), so the
 *        bound exceeds twice the process bound and a hang ends as a MalfunctionError, never
 *        as a bare jest timeout
 */
const CASE_BOUND_MS = 2 * PROCESS_BOUND_MS + 60_000;
jest.setTimeout(CASE_BOUND_MS);

const REPO_ROOT: string = path.join(__dirname, '..');

/**
 * .what = the shape of one finished child process
 * .why = the runner and the install both return it, so it is one named type
 */
type ProcessResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

/**
 * .what = run one command to completion, with its output captured
 * .why = every step of the proof is a child process; one runner gives each the same bound
 */
const runProcess = (input: {
  command: string;
  args: string[];
  cwd: string;
}): ProcessResult => {
  const result = spawnSync(input.command, input.args, {
    cwd: input.cwd,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: PROCESS_BOUND_MS,
  });

  // a spawn fault, a timeout, or a kill by signal leaves a null status, so name the cause rather than read it as exit 1
  if (result.error || result.status === null)
    throw new MalfunctionError('a child process could not run to completion', {
      command: `${input.command} ${input.args.join(' ')}`,
      signal: result.signal,
      boundMs: PROCESS_BOUND_MS,
      cause: result.error ?? new Error(`killed by signal ${result.signal}`),
    });
  return {
    exitCode: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
};

/**
 * .what = the pins the proof runs at, read from this repo's manifest
 * .why = the consumer's host and package manager are this repo's own pins, never latest,
 *        so a release of either cannot red the proof for a cause outside this manifest
 */
const getAllProofPins = (): { rhachet: string; packageManager: string } => {
  const manifest: {
    devDependencies: Record<string, string>;
    packageManager: string | undefined;
  } = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf-8'),
  );
  const rhachetPin = manifest.devDependencies['rhachet'];
  if (!rhachetPin)
    throw new MalfunctionError('rhachet absent from devDependencies', {
      hint: 'the proof pins the consumer host to this repo devDependency on rhachet',
    });

  if (!manifest.packageManager)
    throw new MalfunctionError('packageManager absent from package.json', {
      hint: 'the proof runs pnpm at this repo packageManager pin',
    });

  // corepack may suffix the pin with `+sha512.<hash>`, which npx cannot parse as a version
  return {
    rhachet: rhachetPin,
    packageManager: manifest.packageManager.replace(/\+.*$/, ''),
  };
};

/**
 * .what = pack this repo's build into a tarball, the same one a publish would ship
 * .why = the proof installs the tarball a consumer would get, so it reads the shipped manifest
 */
const genPackedTarball = (): { tarballPath: string } => {
  if (!fs.existsSync(path.join(REPO_ROOT, 'dist', 'index.js')))
    throw new MalfunctionError(
      'dist/index.js absent; the proof packs the build',
      {
        hint: 'run: npm run build',
      },
    );
  // a short path: pnpm names its index file after the tarball path, and a long temp path (the repo
  // root, a symlink dir, a stamp) pushes that name past the 255 byte limit of a file name (ENAMETOOLONG on ci)
  const packDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-'));
  const pack = runProcess({
    command: 'npm',
    args: ['pack', '--ignore-scripts', '--pack-destination', packDir],
    cwd: REPO_ROOT,
  });
  if (pack.exitCode !== 0)
    throw new MalfunctionError('npm pack failed', { stderr: pack.stderr });

  // npm pack prints the tarball name on its last line
  const tarballName = pack.stdout.trim().split('\n').at(-1)?.trim();
  if (!tarballName)
    throw new MalfunctionError('npm pack named no tarball', {
      stdout: pack.stdout,
    });
  return { tarballPath: path.join(packDir, tarballName) };
};

/**
 * .what = install an empty consumer that asks for only rhachet and this package
 * .why = `packageSpec` is a packed tarball for the proof, or a published version for the
 *        record of the release that shipped the defect
 */
const genConsumerWithInstall = (input: {
  slug: string;
  packageSpec: string;
}): {
  consumerDir: string;
  install: ProcessResult;
} => {
  const pins = getAllProofPins();
  const consumerDir = genTempDir({ slug: input.slug, git: true });
  fs.writeFileSync(
    path.join(consumerDir, 'package.json'),
    JSON.stringify(
      {
        name: 'consumer',
        private: true,
        dependencies: {
          rhachet: pins.rhachet,
          'rhachet-roles-ehmpathy': input.packageSpec,
        },
      },
      null,
      2,
    ),
  );

  // install as a consumer would
  const install = runProcess({
    command: 'npx',
    args: [
      '--yes',
      pins.packageManager,
      'install',
      '--ignore-workspace',
      '--no-frozen-lockfile', // the empty consumer has no lockfile, and pnpm freezes by default under CI=true

      '--ignore-scripts',
    ],
    cwd: consumerDir,
  });
  const registryFault = getOneRegistryFaultLine({
    output: `${install.stdout}\n${install.stderr}`,
  });
  if (install.exitCode !== 0 && registryFault)
    throw asRegistryFaultError({
      step: `pnpm install, in a temp consumer of rhachet + ${input.packageSpec}`,
      faultLine: registryFault,
    });
  return { consumerDir, install };
};

describe('package.consumer-install (acceptance)', () => {
  given(
    "[case1] an empty consumer with only rhachet, at this repo's devDependency pin, and the packed rhachet-roles-ehmpathy tarball",
    () => {
      const scene = useBeforeAll(async () =>
        genConsumerWithInstall({
          slug: 'consumer-install-packed',
          packageSpec: `file:${genPackedTarball().tarballPath}`,
        }),
      );

      when('[t0] the consumer installs', () => {
        then('install exits 0', () => {
          // one assertion over the exit code and both streams, so a red prints what the install said
          expect(
            `exit ${scene.install.exitCode}\n${scene.install.stdout}\n${scene.install.stderr}`,
          ).toMatch(/^exit 0\n/);
        });

        then(
          'rhachet-brains-openrouter and rhachet-brains-xai arrive beside the package',
          () => {
            // pnpm links a package's dependencies as peers of its real dir
            const packageDirReal = fs.realpathSync(
              path.join(
                scene.consumerDir,
                'node_modules',
                'rhachet-roles-ehmpathy',
              ),
            );
            const peersDir = path.dirname(packageDirReal);
            expect(
              fs.existsSync(path.join(peersDir, 'rhachet-brains-openrouter')),
            ).toEqual(true);
            expect(
              fs.existsSync(path.join(peersDir, 'rhachet-brains-xai')),
            ).toEqual(true);
          },
        );
      });

      when('[t1] the consumer requires the package main', () => {
        const result = useBeforeAll(async () =>
          runProcess({
            command: 'node',
            args: ['-e', "require('rhachet-roles-ehmpathy')"],
            cwd: scene.consumerDir,
          }),
        );

        then('require("rhachet-roles-ehmpathy") does not throw', () => {
          expect(result.stderr).not.toContain('Cannot find module');
          expect(result.exitCode).toEqual(0);
        });
      });

      when('[t2] the consumer runs rhachet roles link for the mechanic', () => {
        const result = useBeforeAll(async () =>
          runProcess({
            command: path.join(
              scene.consumerDir,
              'node_modules',
              '.bin',
              'rhachet',
            ),
            args: ['roles', 'link', '--repo', 'ehmpathy', '--role', 'mechanic'],
            cwd: scene.consumerDir,
          }),
        );

        then('exit 0, and no "Cannot find module" in its output', () => {
          // fail with the readable tree, so the red names the module and the fix; the
          // maintainer fixes the manifest, so it is a constraint, exit 2
          if (result.exitCode !== 0)
            throw new ConstraintError(asLinkFailureMessage({ result }));
          expect(`${result.stdout}\n${result.stderr}`).not.toContain(
            'Cannot find module',
          );
        });

        then('the mechanic briefs land in the consumer', () => {
          expect(
            fs.existsSync(
              path.join(
                scene.consumerDir,
                '.agent',
                'repo=ehmpathy',
                'role=mechanic',
                'briefs',
              ),
            ),
          ).toEqual(true);
        });
      });
    },
  );

  given(
    '[case2] the same consumer, with the published 1.46.0 — the release that shipped the defect',
    () => {
      // .why = a published version is immutable, so this case keeps a permanent red: it proves
      //        the assertions of case1 catch the exact defect, rather than pass for any reason
      const scene = useBeforeAll(async () =>
        genConsumerWithInstall({
          slug: 'consumer-install-published-1-46-0',
          packageSpec: '1.46.0',
        }),
      );

      when('[t0] the consumer requires the package main', () => {
        const result = useBeforeAll(async () =>
          runProcess({
            command: 'node',
            args: ['-e', "require('rhachet-roles-ehmpathy')"],
            cwd: scene.consumerDir,
          }),
        );

        then(
          'it fails with Cannot find module rhachet-brains-openrouter',
          () => {
            expect(result.exitCode).not.toEqual(0);
            expect(result.stderr).toContain(
              "Cannot find module 'rhachet-brains-openrouter'",
            );
          },
        );
      });
    },
  );
});

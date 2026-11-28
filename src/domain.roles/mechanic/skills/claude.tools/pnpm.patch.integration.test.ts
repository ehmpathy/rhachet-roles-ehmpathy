import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';

/**
 * .what = integration tests for pnpm.patch.sh
 * .why  = prove begin copies the installed package into an edit dir, commit
 *         writes the same patch file `pnpm patch-commit` would and registers it,
 *         and each misuse refuses on both streams with its fix
 */
describe('pnpm.patch.sh', () => {
  const scriptPath = path.join(__dirname, 'pnpm.patch.sh');

  /**
   * .what = a temp repo with one installed package, laid out as pnpm lays it
   * .why  = begin reads node_modules/<name> through its symlink into the .pnpm
   *         dir; the layout is the input contract, so the test builds it for real
   */
  const genRepoWithPackage = (): { tempDir: string; fakeBinDir: string } => {
    const tempDir = genTempDir({ slug: 'pnpm-patch-test', git: true });
    const installDir = path.join(
      tempDir,
      'node_modules/.pnpm/surfwax@1.0.0/node_modules/surfwax',
    );
    fs.mkdirSync(installDir, { recursive: true });
    fs.writeFileSync(
      path.join(installDir, 'index.js'),
      "module.exports = 'wax';\n",
    );
    fs.writeFileSync(
      path.join(installDir, 'package.json'),
      '{ "name": "surfwax", "version": "1.0.0" }\n',
    );
    fs.symlinkSync(
      '.pnpm/surfwax@1.0.0/node_modules/surfwax',
      path.join(tempDir, 'node_modules/surfwax'),
    );
    fs.writeFileSync(
      path.join(tempDir, 'package.json'),
      '{ "name": "reef" }\n',
    );

    /**
     * .mock = pnpm, which records its args and exits 0
     * .why  = commit ends with `pnpm install`, which would reach the npm registry
     *         for a package that does not exist there
     * .real = the patch file and its package.json entry are the skill's own work,
     *         asserted for real below; [case4] runs a real `pnpm install`
     */
    const fakeBinDir = path.join(tempDir, '.fakebin');
    fs.mkdirSync(fakeBinDir);
    fs.writeFileSync(
      path.join(fakeBinDir, 'pnpm'),
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${fakeBinDir}/pnpm.calls"\n`,
    );
    fs.chmodSync(path.join(fakeBinDir, 'pnpm'), '755');
    return { tempDir, fakeBinDir };
  };

  /**
   * .what = run the skill in a repo, with the fake pnpm first on PATH
   * .why  = a commit would reach the registry through a real pnpm
   */
  const run = (input: {
    tempDir: string;
    fakeBinDir: string;
    args: string[];
  }): { stdout: string; stderr: string; exitCode: number } => {
    // drop BASH_ENV: a host rc file it names can define a function that outranks PATH
    const envHermetic = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => key !== 'BASH_ENV'),
    );
    const result = spawnSync('bash', [scriptPath, ...input.args], {
      cwd: input.tempDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...envHermetic, PATH: `${input.fakeBinDir}:${process.env.PATH}` },
    });
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
    };
  };

  const editDir = '.temp/pnpm.patch/surfwax+1.0.0/edit';

  given('[case1] an installed package', () => {
    when('[t0] a patch is begun', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        return {
          ...repo,
          ...run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] }),
        };
      });

      then('exit 0; stdout names the edit dir', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('patch open');
        expect(result.stdout).toContain(`edit: ${editDir}`);
        expect(result.stdout).toMatchSnapshot();
      });
      then('the edit dir is a copy of the installed package', () => {
        expect(
          fs.readFileSync(
            path.join(result.tempDir, editDir, 'index.js'),
            'utf-8',
          ),
        ).toEqual("module.exports = 'wax';\n");
      });
    });

    when('[t1] a patch is begun, edited, and committed', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] });
        fs.writeFileSync(
          path.join(repo.tempDir, editDir, 'index.js'),
          "module.exports = 'reef wax';\n",
        );
        return {
          ...repo,
          ...run({ ...repo, args: ['commit', '--pkg', 'surfwax@1.0.0'] }),
        };
      });

      then('exit 0; stdout names the patch file', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('patch committed');
        expect(result.stdout).toContain('file: patches/surfwax@1.0.0.patch');
        expect(result.stdout).toMatchSnapshot();
      });
      then('the patch diffs package-relative paths', () => {
        const patch = fs.readFileSync(
          path.join(result.tempDir, 'patches/surfwax@1.0.0.patch'),
          'utf-8',
        );
        expect(patch).toContain('--- a/index.js');
        expect(patch).toContain('+++ b/index.js');
        expect(patch).toContain("+module.exports = 'reef wax';");
      });
      then('package.json registers the patch', () => {
        const pkg = JSON.parse(
          fs.readFileSync(path.join(result.tempDir, 'package.json'), 'utf-8'),
        );
        expect(pkg.pnpm.patchedDependencies).toEqual({
          'surfwax@1.0.0': 'patches/surfwax@1.0.0.patch',
        });
      });
      then('pnpm install runs once; the open patch dir is cleared', () => {
        expect(
          fs.readFileSync(path.join(result.fakeBinDir, 'pnpm.calls'), 'utf-8'),
        ).toEqual('install --no-frozen-lockfile\n');
        expect(fs.existsSync(path.join(result.tempDir, editDir))).toBe(false);
      });
    });
  });

  given('[case2] misuse', () => {
    when('[t0] a patch is begun twice', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] });
        return run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] });
      });

      then('exit 2; the refusal names the commit fix on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('a patch is already open');
        expect(result.stdout).toContain(
          'rhx pnpm.patch commit --pkg surfwax@1.0.0',
        );
        expect(result.stderr).toContain('a patch is already open');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] a patch is committed with no edit', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] });
        return run({ ...repo, args: ['commit', '--pkg', 'surfwax@1.0.0'] });
      });

      then('exit 2; the refusal says the edit dir has no change', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('the edit dir has no change');
        expect(result.stderr).toContain('the edit dir has no change');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t2] begin names a version that is not installed', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        return run({ ...repo, args: ['begin', '--pkg', 'surfwax@2.0.0'] });
      });

      then(
        'exit 2; the refusal names the mismatch and how to see what is',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            'node_modules/surfwax does not point at surfwax@2.0.0',
          );
          expect(result.stdout).toContain('pnpm why surfwax');
          expect(result.stderr).toContain('does not point at');
          expect(result.stdout).toMatchSnapshot();
        },
      );
    });

    when('[t3] commit runs with no open patch', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        return run({ ...repo, args: ['commit', '--pkg', 'surfwax@1.0.0'] });
      });

      then('exit 2; the refusal names the begin fix', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('no open patch');
        expect(result.stdout).toContain(
          'rhx pnpm.patch begin --pkg surfwax@1.0.0',
        );
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t4] no verb is given', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        return run({ ...repo, args: ['--pkg', 'surfwax@1.0.0'] });
      });

      then('exit 2; the refusal shows an example call', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('need a verb (begin|commit)');
        expect(result.stderr).toContain('need a verb (begin|commit)');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t5] commit runs and pnpm install fails', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoWithPackage();
        run({ ...repo, args: ['begin', '--pkg', 'surfwax@1.0.0'] });
        fs.writeFileSync(
          path.join(repo.tempDir, editDir, 'index.js'),
          "module.exports = 'reef wax';\n",
        );
        /**
         * .mock = pnpm, which fails as a registry outage would
         * .why  = a real outage cannot be provoked on cue
         * .real = the success path installs for real in [case4]
         */
        fs.writeFileSync(
          path.join(repo.fakeBinDir, 'pnpm'),
          '#!/usr/bin/env bash\necho "ERR_PNPM_FETCH registry unreachable"\nexit 1\n',
        );
        return {
          ...repo,
          ...run({ ...repo, args: ['commit', '--pkg', 'surfwax@1.0.0'] }),
        };
      });

      then(
        'exit 1; a MalfunctionError names the written patch and the rerun on both streams',
        () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: pnpm install failed',
          );
          expect(result.stdout).toContain('file: patches/surfwax@1.0.0.patch');
          expect(result.stdout).toContain('rerun: pnpm install');
          expect(result.stderr).toContain('MalfunctionError');
          expect(result.stdout).not.toContain('patch committed');
        },
      );
      then('the patch file stays, ready for the rerun', () => {
        expect(
          fs.existsSync(
            path.join(result.tempDir, 'patches/surfwax@1.0.0.patch'),
          ),
        ).toBe(true);
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t6] the run sits outside a git repo', () => {
      const result = useThen('it runs', async () => {
        const tempDir = genTempDir({ slug: 'pnpm-patch-nogit' });
        return run({
          tempDir,
          fakeBinDir: tempDir,
          args: ['begin', '--pkg', 'surfwax@1.0.0'],
        });
      });

      then('exit 2; the refusal names the repo root it needs', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('run pnpm.patch inside a git repo');
        expect(result.stderr).toContain('run pnpm.patch inside a git repo');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case3] the contract surface', () => {
    when('[t0] --help is asked for', () => {
      const result = useThen('it runs', async () =>
        run({ ...genRepoWithPackage(), args: ['--help'] }),
      );

      then('exit 0; the header says what it does and how to call it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('.what');
        expect(result.stdout).toContain('begin');
        expect(result.stdout).toMatchSnapshot();
      });
    });

    when('[t1] an unknown arg is passed', () => {
      const result = useThen('it runs', async () =>
        run({ ...genRepoWithPackage(), args: ['--wave'] }),
      );

      then('exit 2; the refusal points to --help on both streams', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown arg --wave (see --help)');
        expect(result.stderr).toContain('unknown arg --wave (see --help)');
        expect(result.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case4] a real package, installed by a real pnpm', () => {
    /**
     * .what = a temp repo whose one dependency a real `pnpm install` lays down
     * .why  = the fake pnpm above proves the patch file and its registration; only
     *         a real install proves pnpm accepts the patch the skill writes
     * .note = a tiny pinned package from the npm registry; pnpm's package cache dir
     *         sits inside the temp repo, so the host cache stays untouched. `CI=true`
     *         is forced: under it pnpm defaults to a frozen lockfile, which refuses
     *         the lockfile change a commit makes on purpose; the skill must still land
     */
    const genRepoInstalledReal = (): {
      tempDir: string;
      env: NodeJS.ProcessEnv;
    } => {
      const tempDir = genTempDir({ slug: 'pnpm-patch-real', git: true });
      fs.writeFileSync(
        path.join(tempDir, 'package.json'),
        '{ "name": "reef", "version": "0.0.0", "dependencies": { "is-number": "7.0.0" } }\n',
      );
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([key]) => key !== 'BASH_ENV'),
      );
      const envReal = {
        ...env,
        CI: 'true',
        npm_config_store_dir: path.join(tempDir, '.pnpm-cache'),
      };
      const pnpmFound = spawnSync('pnpm', ['--version'], { env: envReal });
      if (pnpmFound.status !== 0)
        throw new ConstraintError(
          'pnpm is required for the real install case',
          {
            hint: 'install pnpm (corepack enable pnpm), then rerun',
          },
        );
      const install = spawnSync('pnpm', ['install', '--no-frozen-lockfile'], {
        cwd: tempDir,
        encoding: 'utf-8',
        env: envReal,
      });
      if (install.status !== 0)
        throw new MalfunctionError('the setup pnpm install failed', {
          stdout: install.stdout,
          stderr: install.stderr,
        });
      return { tempDir, env: envReal };
    };

    when('[t0] a patch is begun, edited, and committed', () => {
      const result = useThen('it runs', async () => {
        const repo = genRepoInstalledReal();
        const runReal = (args: string[]) => {
          const out = spawnSync('bash', [scriptPath, ...args], {
            cwd: repo.tempDir,
            encoding: 'utf-8',
            env: repo.env,
          });
          return {
            stdout: out.stdout ?? '',
            stderr: out.stderr ?? '',
            exitCode: out.status ?? 1,
          };
        };
        const begin = runReal(['begin', '--pkg', 'is-number@7.0.0']);
        const editFile = path.join(
          repo.tempDir,
          '.temp/pnpm.patch/is-number+7.0.0/edit/index.js',
        );
        fs.appendFileSync(editFile, "// surf's up\n");
        const commit = runReal(['commit', '--pkg', 'is-number@7.0.0']);
        return { ...repo, begin, commit };
      });

      then('begin and commit each exit 0', () => {
        expect(result.begin.exitCode).toBe(0);
        expect(result.commit.stdout).toContain('patch committed');
        expect(result.commit.exitCode).toBe(0);
      });
      then('pnpm applied the patch: the edit lands in node_modules', () => {
        expect(
          fs.readFileSync(
            path.join(result.tempDir, 'node_modules/is-number/index.js'),
            'utf-8',
          ),
        ).toContain("// surf's up");
      });
      then('the lockfile records the patch', () => {
        expect(
          fs.readFileSync(path.join(result.tempDir, 'pnpm-lock.yaml'), 'utf-8'),
        ).toContain('patches/is-number@7.0.0.patch');
      });
    });
  });
});

import { spawn, spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useThen, when } from 'test-fns';
import { parse as parseYaml } from 'yaml';

/**
 * .what = integration tests for git.package.install.sh
 * .why  = prove each critipath of the vision and each invariant [i1]–[i7]
 *         against a hermetic tree, with no network
 *
 * .mock = pnpm, via GIT_PACKAGE_INSTALL_PNPM (a stub that records its call), in
 *         every case but [case34]
 * .why  = a real install fetches from the registry, takes minutes, and cannot be
 *         made to fault on cue (a stale lock, a purge abort, a 503). the verb's
 *         contract is the pnpm call it composes and the refusals it renders; the
 *         stub records argv, env, cwd, and stdin so each clause is asserted directly
 * .real = [case34] runs the real pnpm (the repo's corepack pin) on a tree of
 *         local file: packages: a refresh, a frozen pass, a stale-lock refusal,
 *         and a store move that real pnpm would purge, refused then allowed
 */
describe('git.package.install.sh', () => {
  const scriptPath = path.join(__dirname, 'git.package.install.sh');

  /**
   * .what = HOME and every dir pnpm reads its default store from, all inside the tree
   * .why  = pnpm takes its default store from PNPM_HOME or XDG_DATA_HOME before HOME, so a
   *         HOME pin alone lets a real run reach the human's shared store
   *         (rule.require.hermetic-tests)
   */
  const asHermeticHomeEnv = (input: {
    home: string;
  }): Record<string, string> => ({
    HOME: input.home,
    PNPM_HOME: path.join(input.home, '.local', 'share', 'pnpm'),
    XDG_DATA_HOME: path.join(input.home, '.local', 'share'),
    XDG_CACHE_HOME: path.join(input.home, '.cache'),
    XDG_CONFIG_HOME: path.join(input.home, '.config'),
  });

  /**
   * .what = a stub pnpm that records each call and acts per STUB_PNPM_OUTCOME
   * .why  = argv, env, cwd, and stdin bytes are what [i4] promises
   */
  const STUB_PNPM = `#!/usr/bin/env bash
if [[ "$1" == "--version" ]]; then echo "\${STUB_PNPM_VERSION:-10.24.0}"; exit 0; fi
{
  echo "argv: $*"
  echo "cwd: $PWD"
  echo "npm_config_confirm_modules_purge=\${npm_config_confirm_modules_purge:-unset}"
  echo "pnpm_config_confirm_modules_purge=\${pnpm_config_confirm_modules_purge:-unset}"
  echo "COREPACK_ENABLE_DOWNLOAD_PROMPT=\${COREPACK_ENABLE_DOWNLOAD_PROMPT:-unset}"
  [ -t 0 ] && echo "stdin: tty"
  [ -t 0 ] || echo "stdin: $(cat | wc -c | tr -d ' ') bytes"
} >> "$STUB_PNPM_RECORD"
case "\${STUB_PNPM_OUTCOME:-ok}" in
  outdated) echo ' ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with "frozen-lockfile" because pnpm-lock.yaml is not up to date with package.json' >&2; exit 1 ;;
  outdated-color) printf '\\033[41m\\033[30m ERR_PNPM_OUTDATED_LOCKFILE \\033[39m\\033[49m \\033[31mCannot install with "frozen-lockfile"\\033[39m\\n' >&2; exit 1 ;;
  config-mismatch) echo ' ERR_PNPM_LOCKFILE_CONFIG_MISMATCH  Cannot proceed with the frozen installation. The current "overrides" configuration does not match the value found in the lockfile' >&2; exit 1 ;;
  fetch503-partial) mkdir -p node_modules/.pnpm; echo ' ERR_PNPM_FETCH_503  GET https://registry.npmjs.org/zod: Service Unavailable' >&2; exit 1 ;;
  abort-purge) echo ' ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY  Aborted removal of modules directory due to no TTY' >&2; exit 1 ;;
  fetch503) echo ' ERR_PNPM_FETCH_503  GET https://registry.npmjs.org/zod: Service Unavailable' >&2; exit 1 ;;
  alien) echo touched >> "$STUB_PNPM_ALIEN" ;;
  reclaim) echo 999999 > .temp/git.package.install/install.claim/pid ;;
  slow) sleep 2; [ -d .temp/git.package.install/install.claim ] && echo "claim: kept" >> "$STUB_PNPM_RECORD"; echo "done: slow" >> "$STUB_PNPM_RECORD" ;;
esac
store=""; prev=""
for a in "$@"; do [[ "$prev" == "--store-dir" ]] && store="$a"; prev="$a"; done
mkdir -p node_modules
printf 'layoutVersion: 5\\nnodeLinker: isolated\\npackageManager: pnpm@%s\\nstoreDir: %s/v10\\nvirtualStoreDir: .pnpm\\n' "\${STUB_PNPM_VERSION:-10.24.0}" "\${store:-$HOME/.local/share/pnpm/store}" > node_modules/.modules.yaml
if [[ "\${STUB_PNPM_OUTCOME:-ok}" == "lockchange" ]]; then echo "# refreshed" >> pnpm-lock.yaml; fi
echo "Done in 1.2s"
`;

  /**
   * .what = a cp wrapper that makes one file hit the link limit, or the whole copy fault
   * .why  = pnpm's store links popular files into every project, so a real tree
   *         carries files at ext4's link limit; `cp -al` fails on them with EMLINK.
   *         a fixture cannot reach 65000 links, so the wrapper reproduces cp's own fault
   * .mock = cp, via PATH, for `cp -al` alone; every other cp call reaches the real cp
   */
  const REAL_CP =
    spawnSync('bash', ['-c', 'command -v cp'], {
      encoding: 'utf-8',
    }).stdout.trim() || '/bin/cp';
  const STUB_CP = `#!/usr/bin/env bash
if [[ "$1" == "-al" && -n "$STUB_CP_FAULT" ]]; then
  echo "cp: cannot create directory '$3': Permission denied" >&2; exit 1
fi
if [[ "$1" == "-al" && -n "$STUB_CP_LIMIT" ]]; then
  REAL_CP -al "$2" "$3" || exit $?
  target="$3/$STUB_CP_LIMIT"
  if [[ -e "$target" ]]; then
    rm -f "$target"
    echo "cp: cannot create hard link '$target' to '$2/$STUB_CP_LIMIT': Too many links" >&2
    exit 1
  fi
  exit 0
fi
exec REAL_CP "$@"
`;

  /**
   * .what = a hermetic git tree with package.json, pnpm-lock.yaml, and a chosen node_modules
   * .why  = d4 (store linked today) is the axis most cases vary on
   */
  const genTree = (input: {
    slug: string;
    linked: 'none' | 'shared' | 'unreadable';
    npmrc?: string;
    patch?: { installed: string };
  }): { root: string; home: string; bin: string; record: string } => {
    const root = fs.realpathSync(genTempDir({ slug: input.slug, git: true }));
    const home = path.join(root, '.temp', 'home');
    const bin = path.join(root, '.temp', 'bin');
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(bin, 'pnpm'), STUB_PNPM, { mode: 0o755 });

    const pkg = {
      name: 'surf-shop',
      version: '1.0.0',
      dependencies: { 'wave-board': '1.0.0' },
      ...(input.patch
        ? {
            pnpm: {
              patchedDependencies: {
                'wave-board@1.0.0': 'patches/wave-board@1.0.0.patch',
              },
            },
          }
        : {}),
    };
    fs.writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify(pkg, null, 2),
    );
    fs.writeFileSync(
      path.join(root, 'pnpm-lock.yaml'),
      "lockfileVersion: '9.0'\n",
    );
    if (input.npmrc) fs.writeFileSync(path.join(root, '.npmrc'), input.npmrc);

    // node_modules as linked today
    if (input.linked !== 'none') {
      fs.mkdirSync(path.join(root, 'node_modules', 'wave-board'), {
        recursive: true,
      });
      fs.writeFileSync(
        path.join(root, 'node_modules', 'wave-board', 'index.js'),
        input.patch?.installed ?? "module.exports = 'tube';\n",
      );
    }
    // a tree linked to its own store is reached by a birth in-test ([case9], [case10])
    if (input.linked === 'shared') {
      const storeDir = path.join(
        home,
        '.local',
        'share',
        'pnpm',
        'store',
        'v10',
      );
      fs.writeFileSync(
        path.join(root, 'node_modules', '.modules.yaml'),
        [
          'layoutVersion: 5',
          'nodeLinker: isolated',
          'packageManager: pnpm@10.24.0',
          `storeDir: ${storeDir}`,
          'virtualStoreDir: .pnpm',
          '',
        ].join('\n'),
      );
    }

    // a declared patch: reverse-applies only against the patched content
    if (input.patch) {
      fs.mkdirSync(path.join(root, 'patches'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'patches', 'wave-board@1.0.0.patch'),
        [
          'diff --git a/index.js b/index.js',
          '--- a/index.js',
          '+++ b/index.js',
          '@@ -1 +1 @@',
          "-module.exports = 'wave';",
          "+module.exports = 'tube';",
          '',
        ].join('\n'),
      );
    }
    return { root, home, bin, record: path.join(root, '.temp', 'pnpm.record') };
  };

  /**
   * .what = run the verb in a tree; a 'y' on stdin proves pnpm never reads it
   */
  const runVerb = (input: {
    tree: { root: string; home: string; bin: string; record: string };
    args: string[];
    outcome?: string;
    version?: string;
    alien?: string;
    pnpm?: string;
    cp?: { limit?: string; fault?: boolean };
    env?: Record<string, string>;
  }): {
    stdout: string;
    stderr: string;
    exitCode: number;
    record: string;
    root: string;
  } => {
    // a cp wrapper on PATH, only when a case asks for a link-limit or a copy fault
    const cpBin = path.join(input.tree.root, '.temp', 'cpbin');
    if (input.cp) {
      fs.mkdirSync(cpBin, { recursive: true });
      fs.writeFileSync(
        path.join(cpBin, 'cp'),
        STUB_CP.replace(/REAL_CP/g, REAL_CP),
        { mode: 0o755 },
      );
    }
    const result = spawnSync('bash', [scriptPath, ...input.args], {
      cwd: input.tree.root,
      encoding: 'utf-8',
      input: 'y\n',
      env: {
        ...process.env,
        ...asHermeticHomeEnv({ home: input.tree.home }),
        GIT_PACKAGE_INSTALL_PNPM:
          input.pnpm ?? path.join(input.tree.bin, 'pnpm'),
        STUB_PNPM_RECORD: input.tree.record,
        STUB_PNPM_OUTCOME: input.outcome ?? 'ok',
        STUB_PNPM_VERSION: input.version ?? '10.24.0',
        STUB_PNPM_ALIEN: input.alien ?? '',
        STUB_CP_LIMIT: input.cp?.limit ?? '',
        STUB_CP_FAULT: input.cp?.fault ? 'true' : '',
        PATH: input.cp ? `${cpBin}:${process.env.PATH}` : process.env.PATH,
        npm_config_confirm_modules_purge: '',
        pnpm_config_confirm_modules_purge: '',
        ...input.env,
      },
    });
    const record = fs.existsSync(input.tree.record)
      ? fs.readFileSync(input.tree.record, 'utf-8')
      : '';
    return {
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
      exitCode: result.status ?? 1,
      record,
      root: input.tree.root,
    };
  };

  // mask the per-run tree path and run id (stamp + pid), so a snapshot reads the same each run
  const asMasked = (input: { text: string; root: string }): string =>
    input.text
      .split(input.root)
      .join('<tree>')
      .replace(/\d{8}T\d{6}Z(\.\d+)?/g, '<stamp>');

  // the snapshot form of one run's stdout
  const asSnap = (input: { run: { stdout: string; root: string } }): string =>
    asMasked({ text: input.run.stdout, root: input.run.root });

  given('[case1] a live tree on the shared pnpm store, the bare call', () => {
    when('[t0] the verb runs with no flags', () => {
      const result = useThen('it plans', () => {
        const tree = genTree({ slug: 'gpi-plan', linked: 'shared' });
        return { ...runVerb({ tree, args: [] }), tree };
      });
      then('it exits 0 and pnpm never runs', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toEqual('');
      });
      then('it names the pnpm call it would make and how to apply', () => {
        expect(result.stdout).toContain('mode: plan');
        expect(result.stdout).toContain(
          'pnpm install --frozen-lockfile --ignore-scripts',
        );
        expect(result.stdout).toContain('rhx git.package.install --mode apply');
      });
      then('the plan matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case2] a live tree on the shared pnpm store', () => {
    when('[t0] --mode apply runs', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-apply', linked: 'shared' });
        return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
      });
      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });
      then('a success writes to stdout alone, never stderr', () => {
        expect(result.stdout).toContain('🐢 righteous!');
        expect(result.stderr).toEqual('');
      });
      then(
        '[i4] pnpm runs frozen, hooks off, on the store linked today',
        () => {
          expect(result.record).toContain(
            `argv: install --frozen-lockfile --ignore-scripts --store-dir ${result.tree.home}/.local/share/pnpm/store`,
          );
        },
      );
      then('[i4] pnpm reads no stdin, though the caller piped a y', () => {
        expect(result.record).toContain('stdin: 0 bytes');
      });
      then('[i4] the corepack download prompt is off', () => {
        expect(result.record).toContain('COREPACK_ENABLE_DOWNLOAD_PROMPT=0');
      });
      then(
        '[i4] the purge confirm is set on, in all three forms, without consent',
        () => {
          expect(result.record).toContain(
            'npm_config_confirm_modules_purge=true',
          );
          expect(result.record).toContain(
            'pnpm_config_confirm_modules_purge=true',
          );
          expect(result.record).toContain('--config.confirmModulesPurge=true');
          expect(result.record).not.toContain('confirmModulesPurge=false');
        },
      );
      then('the apply matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t1] the tree was linked by a pnpm that writes .modules.yaml as json',
      () => {
        const result = useThen('it installs', () => {
          const tree = genTree({ slug: 'gpi-apply-json', linked: 'shared' });
          // pnpm >= 10.3x writes the same keys as json, which is yaml too
          const storeDir = path.join(
            tree.home,
            '.local',
            'share',
            'pnpm',
            'store',
            'v10',
          );
          fs.writeFileSync(
            path.join(tree.root, 'node_modules', '.modules.yaml'),
            JSON.stringify(
              {
                layoutVersion: 5,
                nodeLinker: 'isolated',
                packageManager: 'pnpm@10.24.0',
                storeDir,
                virtualStoreDir: '.pnpm',
              },
              null,
              2,
            ),
          );
          return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
        });
        then(
          '[i1] it reads the store linked today, so no purge is owed',
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain('(linked today)');
            expect(result.stdout).not.toContain('purge');
          },
        );
        then('[i4] pnpm runs frozen on the store linked today', () => {
          expect(result.record).toContain(
            `argv: install --frozen-lockfile --ignore-scripts --store-dir ${result.tree.home}/.local/share/pnpm/store`,
          );
        });
      },
    );
  });

  given(
    '[case3] a live tree on the shared pnpm store, asked to move to the tree store',
    () => {
      when('[t0] --store tree runs with no consent', () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-move-refused', linked: 'shared' });
          return {
            ...runVerb({ tree, args: ['--mode', 'apply', '--store', 'tree'] }),
            tree,
          };
        });
        then('[i1] it exits 2 before pnpm runs', () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
        });
        then('it names the fix on stdout and stderr both', () => {
          const fix =
            'rhx git.package.install --mode apply --store tree --purge allow';
          expect(result.stdout).toContain(
            '✋ ConstraintError: a store move would purge node_modules',
          );
          expect(result.stdout).toContain(fix);
          expect(result.stderr).toContain(fix);
        });
        then('the refusal matches its snapshot', () => {
          expect(
            asMasked({ text: result.stdout, root: result.tree.root }),
          ).toMatchSnapshot();
        });
      });

      when('[t1] --force runs on the same move, still with no consent', () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({
            slug: 'gpi-force-no-consent',
            linked: 'shared',
          });
          return runVerb({
            tree,
            args: ['--mode', 'apply', '--store', 'tree', '--force'],
          });
        });
        then('[i7] --force grants no consent', () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
        });
        then('the refusal matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case4] a live tree on the shared pnpm store, with consent to move',
    () => {
      when('[t0] --store tree --purge allow runs', () => {
        const result = useThen('it installs', () => {
          const tree = genTree({ slug: 'gpi-move-allowed', linked: 'shared' });
          return {
            ...runVerb({
              tree,
              args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
            }),
            tree,
          };
        });
        then('it exits 0', () => {
          expect(result.exitCode).toBe(0);
        });
        then('pnpm targets the tree-owned store', () => {
          expect(result.record).toContain(
            `--store-dir ${result.tree.root}/.temp/pnpm.store`,
          );
        });
        then('[i4] the purge confirm is off in all three forms', () => {
          expect(result.record).toContain(
            'npm_config_confirm_modules_purge=false',
          );
          expect(result.record).toContain(
            'pnpm_config_confirm_modules_purge=false',
          );
          expect(result.record).toContain('--config.confirmModulesPurge=false');
          expect(result.record).toContain('stdin: 0 bytes');
        });
        then('the apply matches its snapshot', () => {
          expect(
            asMasked({ text: result.stdout, root: result.tree.root }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given('[case6] a live tree, rehearsed', () => {
    when('[t0] --mode rehearse runs', () => {
      const result = useThen('it rehearses', () => {
        const tree = genTree({ slug: 'gpi-rehearse', linked: 'shared' });
        const modulesBefore = fs.readFileSync(
          path.join(tree.root, 'node_modules', '.modules.yaml'),
          'utf-8',
        );
        const run = runVerb({ tree, args: ['--mode', 'rehearse'] });
        const modulesAfter = fs.readFileSync(
          path.join(tree.root, 'node_modules', '.modules.yaml'),
          'utf-8',
        );
        return { ...run, tree, modulesBefore, modulesAfter };
      });
      then('it exits 0', () => {
        expect(result.exitCode).toBe(0);
      });
      then(
        '[i3] pnpm runs in the copy, its store dir inside the copy (F7)',
        () => {
          expect(result.record).toMatch(
            /cwd: .*\/\.temp\/git\.package\.install\/rehearse\./,
          );
          expect(result.record).toMatch(
            /--store-dir .*\/\.temp\/git\.package\.install\/rehearse\.[^ ]+\/\.temp\/pnpm\.store/,
          );
        },
      );
      then(
        '[i3] the real .modules.yaml is untouched, though pnpm rewrote the copy (F8)',
        () => {
          expect(result.modulesAfter).toEqual(result.modulesBefore);
        },
      );
      then('the copy is removed after a clean rehearse', () => {
        const dir = path.join(result.tree.root, '.temp', 'git.package.install');
        expect(fs.readdirSync(dir)).toEqual([]);
      });
      then('the rehearse matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] pnpm writes a path outside the copy', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-rehearse-alien', linked: 'shared' });
        const alien = path.join(
          tree.root,
          'node_modules',
          'wave-board',
          'index.js',
        );
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'rehearse'],
            outcome: 'alien',
            alien,
          }),
          alien,
        };
      });
      then('[i3] it exits 1 and names the alien path', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: rehearse wrote outside its copy',
        );
        expect(result.stdout).toContain(`alien: ${result.alien}`);
        expect(result.stderr).toContain('rehearse wrote outside its copy');
      });
      then('the malfunction matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given(
    '[case32] a live tree whose files sit at the filesystem link limit',
    () => {
      when('[t0] --mode rehearse runs and cp cannot hardlink one file', () => {
        const result = useThen('it rehearses', () => {
          const tree = genTree({
            slug: 'gpi-link-limit',
            linked: 'shared',
            patch: { installed: "module.exports = 'tube';\n" },
          });
          return runVerb({
            tree,
            args: ['--mode', 'rehearse'],
            cp: { limit: 'wave-board/index.js' },
          });
        });
        then(
          'the file gets a real copy, so the patch reads back in the copy',
          () => {
            // clamp: cp -al fails with EMLINK on a file at the link limit, so that file gets a real copy
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain(
              'patches: 1 declared, 1 read back ✔',
            );
            expect(result.stdout).toContain('real tree: untouched ✔');
          },
        );
        then('the rehearse matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      });

      when('[t1] cp faults for another cause', () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-copy-fault', linked: 'shared' });
          return {
            ...runVerb({
              tree,
              args: ['--mode', 'rehearse'],
              cp: { fault: true },
            }),
            tree,
          };
        });
        then('it exits 1 as a malfunction, before pnpm runs', () => {
          expect(result.exitCode).toBe(1);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain(
            '💥 MalfunctionError: the rehearse copy could not be made',
          );
          expect(result.stderr).toContain('Permission denied');
        });
        then('the failed copy is cleared', () => {
          const dir = path.join(
            result.tree.root,
            '.temp',
            'git.package.install',
          );
          const left = fs
            .readdirSync(dir)
            .filter((name) => !name.endsWith('.cp.log'));
          expect(left).toEqual([]);
        });
        then('the malfunction matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      });
    },
  );

  given('[case39] a tree the verb cannot install frozen', () => {
    when('[t0] no pnpm-lock.yaml, --mode apply under frozen', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-no-lock', linked: 'none' });
        fs.rmSync(path.join(tree.root, 'pnpm-lock.yaml'));
        return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
      });
      then('it exits 2 before pnpm runs, and names the lock birth', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '✋ ConstraintError: pnpm-lock.yaml is absent; a frozen install needs one',
        );
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply --lock refresh',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] an npm tree, under --lock refresh', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-npm-tree', linked: 'none' });
        fs.rmSync(path.join(tree.root, 'pnpm-lock.yaml'));
        fs.writeFileSync(path.join(tree.root, 'package-lock.json'), '{}\n');
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'apply', '--lock', 'refresh'],
          }),
          tree,
        };
      });
      then('it exits 2 before pnpm runs, and births no second lock', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '✋ ConstraintError: this tree is locked by package-lock.json, not pnpm',
        );
        expect(result.stderr).toContain('└─ npm ci');
        expect(
          fs.existsSync(path.join(result.tree.root, 'pnpm-lock.yaml')),
        ).toBe(false);
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1.1] a yarn tree, under --lock refresh', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-yarn-tree', linked: 'none' });
        fs.rmSync(path.join(tree.root, 'pnpm-lock.yaml'));
        fs.writeFileSync(path.join(tree.root, 'yarn.lock'), '\n');
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'apply', '--lock', 'refresh'],
          }),
          tree,
        };
      });
      then(
        'it exits 2 before pnpm runs, and hands the unpaved yarn call to the human',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain(
            'fix: ask your human to install it with the package manager that owns yarn.lock; no rhx verb runs it',
          );
          expect(result.stdout).toContain('└─ yarn install --frozen-lockfile');
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] a lock whose config no longer fits, under frozen', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-config-mismatch', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply'],
          outcome: 'config-mismatch',
        });
      });
      then('it exits 2 and names the refresh, never a bare retry', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('ERR_PNPM_LOCKFILE_CONFIG_MISMATCH');
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply --lock refresh',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  // .note = a clamp of invariant [i3] (rehearse proves the real tree untouched), not a catalog case
  given('[case40] a tree whose virtual dir is an absolute path', () => {
    when('[t0] --mode rehearse runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-vdir-abs', linked: 'shared' });
        const outside = path.join(tree.home, 'vdir-outside');
        fs.writeFileSync(
          path.join(tree.root, '.npmrc'),
          `virtual-store-dir=${outside}\n`,
        );
        return {
          // the move of the virtual dir is a purge; consent, so the run reaches the seal check
          ...runVerb({
            tree,
            args: ['--mode', 'rehearse', '--purge', 'allow'],
          }),
          tree,
          outside,
        };
      });
      then(
        '[i3] it exits 2 before pnpm runs, and writes naught outside',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain('resolves outside the rehearse copy');
          expect(fs.existsSync(result.outside)).toBe(false);
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case7] a lock that no longer fits package.json', () => {
    when('[t0] --mode apply runs under frozen', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-stale-lock', linked: 'shared' });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'], outcome: 'outdated' }),
          tree,
        };
      });
      then('it exits 2 and names the refresh', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          '✋ ConstraintError: pnpm-lock.yaml does not fit package.json',
        );
        expect(result.stdout).toContain('ERR_PNPM_OUTDATED_LOCKFILE');
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply --lock refresh',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t3] pnpm colors its error line, as it does when the env forces color',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-stale-color', linked: 'shared' });
          return runVerb({
            tree,
            args: ['--mode', 'apply'],
            outcome: 'outdated-color',
          });
        });
        then('the refusal names the pnpm error with no color codes', () => {
          // clamp: a real pnpm under FORCE_COLOR wrapped its error line in escape codes
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '├─ pnpm: ERR_PNPM_OUTDATED_LOCKFILE  Cannot install with "frozen-lockfile"',
          );
          expect(result.stdout).not.toContain('\x1b[');
        });
      },
    );

    when('[t1] --lock refresh runs', () => {
      const result = useThen('it refreshes', () => {
        const tree = genTree({ slug: 'gpi-refresh', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh'],
          outcome: 'lockchange',
        });
      });
      then('pnpm runs with --no-frozen-lockfile', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          'argv: install --no-frozen-lockfile --ignore-scripts',
        );
      });
      then('it says the lock changed and must be staged', () => {
        expect(result.stdout).toContain(
          'pnpm-lock.yaml: changed — stage it with the package.json edit',
        );
      });
      then('the refresh matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t2] a stale lock meets an apply that also moves its store', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-stale-move', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
          outcome: 'outdated',
        });
      });
      then('the fix keeps every flag the caller gave', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          'rhx git.package.install --mode apply --lock refresh --store tree --purge allow',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case8] a fresh tree with no node_modules', () => {
    when('[t0] --scripts on runs', () => {
      const result = useThen('it births the tree', () => {
        const tree = genTree({ slug: 'gpi-birth', linked: 'none' });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply', '--scripts', 'on'] }),
          tree,
        };
      });
      then('pnpm runs with lifecycle hooks on, on pnpm default store', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          'argv: install --frozen-lockfile --config.confirmModulesPurge=true\n',
        );
      });
      then('the birth matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] --birth runs', () => {
      const result = useThen('it births the tree', () => {
        const tree = genTree({ slug: 'gpi-birth-alias', linked: 'none' });
        return runVerb({ tree, args: ['--mode', 'apply', '--birth'] });
      });
      then('--birth is an alias of --scripts on, and the leaf says so', () => {
        expect(result.stdout).toContain('scripts: on (birth)');
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          'argv: install --frozen-lockfile --config.confirmModulesPurge=true\n',
        );
      });
      then('the birth matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  // .note = a grain of catalog case=8 (birth): the steer a fresh tree reads before its birth
  given('[case8.1] a fresh tree, the day-one steer', () => {
    when('[t0] the bare plan runs', () => {
      const result = useThen('it plans', () => {
        const tree = genTree({ slug: 'gpi-fresh-plan', linked: 'none' });
        return { ...runVerb({ tree, args: [] }), tree };
      });
      then('[i2] it says this is the one chance to run hooks', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          "scripts: off — hooks run only at a tree's birth; to run them, add --birth",
        );
      });
      then(
        '[o9] it offers the birth on the tree store beside the bare apply',
        () => {
          expect(result.stdout).toContain(
            '└─ rhx git.package.install --mode apply --store tree --birth',
          );
        },
      );
      then('the plan matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] the bare apply runs', () => {
      const result = useThen('it births the tree, hooks off', () => {
        const tree = genTree({ slug: 'gpi-fresh-apply', linked: 'none' });
        return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
      });
      then('it runs --ignore-scripts and names the way back to hooks', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain('--ignore-scripts');
        expect(result.stdout).toContain(
          'scripts: off — the birth ran with hooks off; to run them, clear node_modules, then --birth',
        );
      });
      then('the store leaf names the store the birth linked, read back', () => {
        expect(result.stdout).toContain('(linked now)');
        expect(result.stdout).not.toContain('none linked today');
      });
      then('the tree leaf says the birth linked it, never still fresh', () => {
        // .note = a clamp: the leaf once printed the pre-apply read beside a (linked now) peer
        expect(result.stdout).toContain('├─ tree: live (linked now)');
        expect(result.stdout).not.toContain('tree: fresh');
      });
      then('the apply matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case12] a live tree, asked for lifecycle hooks', () => {
    when('[t0] --scripts on runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-scripts-live', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'apply', '--scripts', 'on'] });
      });
      then('[i2] it exits 2 before pnpm runs, and names the bare apply', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain("run only at a tree's birth");
        expect(result.stderr).toContain('rhx git.package.install --mode apply');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t3] --birth runs on a live tree that owns its pnpm store', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-birth-own', linked: 'shared' });
        // the tree's own pnpm store, as a prior `--store tree` left it
        fs.mkdirSync(path.join(tree.root, '.temp', 'pnpm.store'), {
          recursive: true,
        });
        return runVerb({ tree, args: ['--mode', 'apply', '--birth'] });
      });
      then(
        '[F10] the rebirth it names keeps the tree on its own pnpm store',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain(
            '└─ rhx git.package.install --mode apply --birth',
          );
        },
      );
    });

    when(
      '[t6] the named rebirth runs on a cleared tree that owns its pnpm store',
      () => {
        const result = useThen('it births the tree, hooks on', () => {
          const tree = genTree({ slug: 'gpi-rebirth-run', linked: 'none' });
          fs.mkdirSync(path.join(tree.root, '.temp', 'pnpm.store'), {
            recursive: true,
          });
          return runVerb({ tree, args: ['--mode', 'apply', '--birth'] });
        });
        then('[F10] the birth runs hooks on the tree store', () => {
          expect(result.exitCode).toBe(0);
          expect(result.record).toContain(
            `--store-dir ${result.root}/.temp/pnpm.store`,
          );
          expect(result.record).not.toContain('--ignore-scripts');
        });
        then('the birth matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );

    when('[t4] a bare apply on a cleared tree that owns its pnpm store', () => {
      const result = useThen('it births the tree', () => {
        const tree = genTree({ slug: 'gpi-rebirth-own', linked: 'none' });
        // the tree's own pnpm store survives the clear of node_modules
        fs.mkdirSync(path.join(tree.root, '.temp', 'pnpm.store'), {
          recursive: true,
        });
        return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
      });
      then('[F10] kept reads the tree store found on disk', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          `--store-dir ${result.tree.root}/.temp/pnpm.store`,
        );
        expect(result.stdout).toContain("(the tree's own, found on disk)");
      });
      then('the apply matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t5] a retry on a partial tree that owns its pnpm store', () => {
      const result = useThen('it relinks the tree', () => {
        // a bare apply that faulted midway: node_modules linked, no .modules.yaml
        const tree = genTree({ slug: 'gpi-partial-own', linked: 'unreadable' });
        fs.mkdirSync(path.join(tree.root, '.temp', 'pnpm.store'), {
          recursive: true,
        });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply', '--purge', 'allow'] }),
          tree,
        };
      });
      then('[F10] kept reads the tree store, not the shared one', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          `--store-dir ${result.tree.root}/.temp/pnpm.store`,
        );
      });
      then('the apply matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] --birth runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-birth-live', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'apply', '--birth'] });
      });
      then('the refusal names the flag the caller typed', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          "lifecycle hooks (--birth) run only at a tree's birth",
        );
        expect(result.stdout).toContain('fix: drop --birth;');
        expect(result.stdout).not.toContain('--scripts on');
        expect(result.stdout).toContain('/node_modules --recursive');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when(
      '[t2] --birth --purge allow runs on a tree a faulted birth left unreadable',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-rebirth', linked: 'unreadable' });
          return runVerb({
            tree,
            args: ['--mode', 'apply', '--birth', '--purge', 'allow'],
          });
        });
        then(
          '[i2] an unreadable tree is live, never fresh; the fix names how to clear it',
          () => {
            expect(result.exitCode).toBe(2);
            expect(result.record).toEqual('');
            expect(result.stdout).toContain("run only at a tree's birth");
            expect(result.stdout).toContain('rhx rmsafe --path ');
            expect(result.stdout).toContain('/node_modules --recursive');
          },
        );
        then('the named apply keeps the purge consent the caller typed', () => {
          expect(result.stderr).toContain(
            'rhx git.package.install --mode apply --purge allow',
          );
        });
        then('the refusal matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );
  });

  // .note = a grain of catalog case=6 (rehearse) × case=8 (birth): hooks stay off in the copy
  given('[case37] a fresh tree rehearses its birth', () => {
    when('[t0] --mode rehearse --birth runs', () => {
      const result = useThen('it rehearses', () => {
        const tree = genTree({ slug: 'gpi-rehearse-birth', linked: 'none' });
        return runVerb({ tree, args: ['--mode', 'rehearse', '--birth'] });
      });
      then(
        '[i3] hooks never run in the copy, since a hook can reach the real repo past it',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.record).toContain('--ignore-scripts');
          expect(result.stdout).toContain(
            'scripts: off in the copy; hooks run only at the apply',
          );
        },
      );
      then('the apply it names still asks for the birth', () => {
        expect(result.stdout).toContain(
          'rhx git.package.install --mode apply --birth',
        );
      });
      then('the rehearse matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  // .note = a clamp of invariant [i1] (no purge without consent), not a catalog case
  given(
    '[case38] an ambient purge confirm set off, with no consent given',
    () => {
      when('[t0] --mode apply runs', () => {
        const result = useThen('it runs', () => {
          const tree = genTree({
            slug: 'gpi-ambient-confirm',
            linked: 'shared',
            npmrc: 'confirm-modules-purge=false\n',
          });
          return runVerb({
            tree,
            args: ['--mode', 'apply'],
            env: {
              npm_config_confirm_modules_purge: 'false',
              pnpm_config_confirm_modules_purge: 'false',
            },
          });
        });
        then(
          "[i1] the verb forces pnpm's purge confirm on, so pnpm's own abort stays armed",
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.record).toContain(
              '--config.confirmModulesPurge=true',
            );
            expect(result.record).toContain(
              'npm_config_confirm_modules_purge=true',
            );
            expect(result.record).toContain(
              'pnpm_config_confirm_modules_purge=true',
            );
          },
        );
      });
    },
  );

  given(
    '[case9] two trees on one machine: a peer on the shared store, a fresh tree',
    () => {
      when(
        '[t0] the fresh tree is born on its own store, then applies bare later',
        () => {
          const result = useThen('it runs twice', () => {
            const peer = genTree({ slug: 'gpi-peer', linked: 'shared' });
            const fresh = genTree({ slug: 'gpi-fresh', linked: 'none' });
            const birth = runVerb({
              tree: fresh,
              args: ['--mode', 'apply', '--store', 'tree', '--scripts', 'on'],
            });
            const later = runVerb({ tree: fresh, args: ['--mode', 'apply'] });
            return { peer, fresh, birth, later };
          });
          then('the birth targets the fresh tree own store', () => {
            expect(result.birth.exitCode).toBe(0);
            expect(result.birth.record).toContain(
              `--store-dir ${result.fresh.root}/.temp/pnpm.store`,
            );
          });
          then(
            '[F10] the later bare apply keeps that store, with no purge',
            () => {
              expect(result.later.exitCode).toBe(0);
              expect(result.later.record).toContain(
                `argv: install --frozen-lockfile --ignore-scripts --store-dir ${result.fresh.root}/.temp/pnpm.store --config.confirmModulesPurge=true\n`,
              );
              expect(result.later.stdout).not.toContain('purge');
            },
          );
          then('the peer tree never sees a write', () => {
            expect(fs.existsSync(result.peer.record)).toBe(false);
          });
          then('the birth and the later apply match their snapshots', () => {
            expect(asSnap({ run: result.birth })).toMatchSnapshot();
            expect(asSnap({ run: result.later })).toMatchSnapshot();
          });
        },
      );
    },
  );

  given('[case10] the first day of a clone', () => {
    when('[t0] it plans, is refused, consents, and applies again', () => {
      const result = useThen('it walks the day', () => {
        const tree = genTree({ slug: 'gpi-first-day', linked: 'shared' });
        const plan = runVerb({ tree, args: ['--store', 'tree'] });
        const refused = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree'],
        });
        const allowed = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
        });
        const bare = runVerb({ tree, args: ['--mode', 'apply'] });
        return { plan, refused, allowed, bare };
      });
      then('the plan names the consent the apply will need', () => {
        expect(result.plan.exitCode).toBe(0);
        expect(result.plan.stdout).toContain('purge: needs consent');
        expect(result.plan.stdout).toContain(
          'rhx git.package.install --mode apply --store tree --purge allow',
        );
      });
      then(
        'the apply with no consent is refused, the consent then lands',
        () => {
          expect(result.refused.exitCode).toBe(2);
          expect(result.allowed.exitCode).toBe(0);
        },
      );
      then('the next bare apply keeps the tree store, no purge', () => {
        expect(result.bare.exitCode).toBe(0);
        expect(result.bare.stdout).not.toContain('purge');
      });
      then('each step of the day matches its snapshot', () => {
        expect(asSnap({ run: result.plan })).toMatchSnapshot();
        expect(asSnap({ run: result.allowed })).toMatchSnapshot();
        expect(asSnap({ run: result.bare })).toMatchSnapshot();
      });
    });
  });

  given('[case11] pnpm faults mid-apply on a down registry', () => {
    when(
      '[t0] --mode apply runs, then runs again once the registry answers',
      () => {
        const result = useThen('it runs twice', () => {
          const tree = genTree({ slug: 'gpi-fault', linked: 'shared' });
          const fault = runVerb({
            tree,
            args: ['--mode', 'apply'],
            outcome: 'fetch503',
          });
          const retry = runVerb({ tree, args: ['--mode', 'apply'] });
          return { tree, fault, retry };
        });
        then('the fault exits 1 as a malfunction, with a log', () => {
          expect(result.fault.exitCode).toBe(1);
          expect(result.fault.stdout).toContain(
            '💥 MalfunctionError: pnpm install failed (pnpm exit 1)',
          );
          expect(result.fault.stdout).toContain('ERR_PNPM_FETCH_503');
          const logDir = path.join(
            result.tree.root,
            '.log',
            'role=mechanic',
            'skill=git.package.install',
          );
          expect(fs.readdirSync(logDir).length).toBeGreaterThan(0);
        });
        then('the re-run converges', () => {
          expect(result.retry.exitCode).toBe(0);
        });
        then('the fault matches its snapshot', () => {
          expect(
            asMasked({ text: result.fault.stdout, root: result.tree.root }),
          ).toMatchSnapshot();
        });
      },
    );

    when(
      '[t2] a first install faults after pnpm linked part of node_modules',
      () => {
        const result = useThen(
          'it faults, then the named retry converges',
          () => {
            const tree = genTree({ slug: 'gpi-fault-birth', linked: 'none' });
            const fault = runVerb({
              tree,
              args: ['--mode', 'apply'],
              outcome: 'fetch503-partial',
            });
            const retry = runVerb({
              tree,
              args: ['--mode', 'apply', '--purge', 'allow'],
            });
            return { fault, retry };
          },
        );
        then(
          'the fault names a retry that consents to relink the partial tree',
          () => {
            expect(result.fault.exitCode).toBe(1);
            expect(result.fault.stdout).toContain(
              'pnpm left a partial node_modules',
            );
            expect(result.fault.stdout).toContain(
              'rhx git.package.install --mode apply --purge allow',
            );
          },
        );
        then('the named retry converges', () => {
          expect(result.retry.exitCode).toBe(0);
        });
        then('the fault matches its snapshot', () => {
          expect(asSnap({ run: result.fault })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t3] a first install with --birth faults after pnpm linked part of node_modules',
      () => {
        const result = useThen(
          'it faults, then the named steps converge with hooks on',
          () => {
            const tree = genTree({ slug: 'gpi-fault-rebirth', linked: 'none' });
            const fault = runVerb({
              tree,
              args: ['--mode', 'apply', '--birth'],
              outcome: 'fetch503-partial',
            });
            // the fix's first step, as rmsafe would run it
            fs.rmSync(path.join(tree.root, 'node_modules'), {
              recursive: true,
              force: true,
            });
            fs.rmSync(tree.record, { force: true });
            const retry = runVerb({
              tree,
              args: ['--mode', 'apply', '--birth'],
            });
            return { fault, retry };
          },
        );
        then(
          '[i2] the fix clears the partial tree first, then reruns the birth',
          () => {
            expect(result.fault.exitCode).toBe(1);
            expect(result.fault.stdout).toContain('├─ rhx rmsafe --path ');
            expect(result.fault.stdout).toContain(
              'rhx git.package.install --mode apply --birth',
            );
            expect(result.fault.stdout).not.toContain('--purge allow');
          },
        );
        then('the named birth converges, with hooks on', () => {
          expect(result.retry.exitCode).toBe(0);
          expect(result.retry.record).not.toContain('--ignore-scripts');
        });
        then('the fault matches its snapshot', () => {
          expect(asSnap({ run: result.fault })).toMatchSnapshot();
        });
      },
    );

    when('[t1] the fault meets an apply with flags', () => {
      const result = useThen('it faults', () => {
        const tree = genTree({ slug: 'gpi-fault-flags', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
          outcome: 'fetch503',
        });
      });
      then('"the same command converges" names that same command', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          'rhx git.package.install --mode apply --store tree --purge allow',
        );
      });
      then('the fault matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case14] a tree with a declared patch', () => {
    when('[t0] the installed package carries the patch', () => {
      const result = useThen('it applies', () => {
        const tree = genTree({
          slug: 'gpi-patch-ok',
          linked: 'shared',
          patch: { installed: "module.exports = 'tube';\n" },
        });
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then('[i5] the patch reads back', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('patches: 1 declared, 1 read back ✔');
      });
      then('the apply matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t1] the installed package lacks the patch', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({
          slug: 'gpi-patch-bad',
          linked: 'shared',
          patch: { installed: "module.exports = 'wave';\n" },
        });
        return { ...runVerb({ tree, args: ['--mode', 'apply'] }), tree };
      });
      then('[i5] it fails loud as a malfunction', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: a declared patch did not read back',
        );
        expect(result.stdout).toContain(
          'patch: patches/wave-board@1.0.0.patch',
        );
        expect(result.stderr).toContain('a declared patch did not read back');
      });
      then('the refusal names the reason git gave', () => {
        expect(result.stdout).toContain('why: git: ');
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t3] the patch is declared in pnpm-workspace.yaml alone, and the package lacks it',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({
            slug: 'gpi-patch-yaml',
            linked: 'shared',
            patch: { installed: "module.exports = 'wave';\n" },
          });
          // move the declaration out of package.json into the workspace file, as pnpm 10 allows
          const pkgPath = path.join(tree.root, 'package.json');
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
          delete pkg.pnpm;
          fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
          fs.writeFileSync(
            path.join(tree.root, 'pnpm-workspace.yaml'),
            "patchedDependencies:\n  'wave-board@1.0.0': patches/wave-board@1.0.0.patch\n",
          );
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i5] the yaml patch is read back, and its fault is loud', () => {
          // a patch declared only in the workspace file must still read back
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: a declared patch did not read back',
          );
          expect(result.stdout).toContain(
            'patch: patches/wave-board@1.0.0.patch',
          );
          expect(result.stdout).not.toContain('none declared');
        });
      },
    );

    when(
      '[t4] the patched package is a transitive dependency, under .pnpm alone',
      () => {
        const result = useThen('it applies', () => {
          const tree = genTree({
            slug: 'gpi-patch-deep',
            linked: 'shared',
            patch: { installed: "module.exports = 'tube';\n" },
          });
          // the isolated linker puts a transitive dependency under .pnpm, never at the top level
          const deep = path.join(
            tree.root,
            'node_modules',
            '.pnpm',
            'wave-board@1.0.0_patch_hash=abc',
            'node_modules',
          );
          fs.mkdirSync(deep, { recursive: true });
          fs.renameSync(
            path.join(tree.root, 'node_modules', 'wave-board'),
            path.join(deep, 'wave-board'),
          );
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i5] the patch reads back from its .pnpm dir', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('patches: 1 declared, 1 read back ✔');
        });
      },
    );

    when(
      '[t7] a transitive patched package under a custom virtualStoreDir',
      () => {
        const result = useThen('it applies', () => {
          const tree = genTree({
            slug: 'gpi-patch-vdir',
            linked: 'shared',
            npmrc: 'virtual-store-dir=node_modules/.vdir\n',
            patch: { installed: "module.exports = 'tube';\n" },
          });
          const deep = path.join(
            tree.root,
            'node_modules',
            '.vdir',
            'wave-board@1.0.0_patch_hash=abc',
            'node_modules',
          );
          fs.mkdirSync(deep, { recursive: true });
          fs.renameSync(
            path.join(tree.root, 'node_modules', 'wave-board'),
            path.join(deep, 'wave-board'),
          );
          // the linker move is a purge cause, so the caller consents
          return runVerb({
            tree,
            args: ['--mode', 'apply', '--purge', 'allow'],
          });
        });
        then(
          '[i5] the patch reads back from the virtual dir the tree declares',
          () => {
            expect(result.exitCode).toBe(0);
            expect(result.stdout).toContain(
              'patches: 1 declared, 1 read back ✔',
            );
          },
        );
      },
    );

    when(
      '[t5] the yaml declares the patch in flow form, which the verb cannot read',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({
            slug: 'gpi-patch-flow',
            linked: 'shared',
            patch: { installed: "module.exports = 'tube';\n" },
          });
          const pkgPath = path.join(tree.root, 'package.json');
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
          delete pkg.pnpm;
          fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
          fs.writeFileSync(
            path.join(tree.root, 'pnpm-workspace.yaml'),
            "patchedDependencies: {'wave-board@1.0.0': patches/wave-board@1.0.0.patch}\n",
          );
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i5] it fails closed, never as none declared', () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            'patchedDependencies is declared in a form the verb cannot read',
          );
          expect(result.stdout).not.toContain('none declared');
        });
        then('the malfunction matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );

    when('[t6] the yaml block form carries comments', () => {
      const result = useThen('it applies', () => {
        const tree = genTree({
          slug: 'gpi-patch-comment',
          linked: 'shared',
          patch: { installed: "module.exports = 'tube';\n" },
        });
        const pkgPath = path.join(tree.root, 'package.json');
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
        delete pkg.pnpm;
        fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
        fs.writeFileSync(
          path.join(tree.root, 'pnpm-workspace.yaml'),
          "patchedDependencies: # pinned fixes\n  'wave-board@1.0.0': patches/wave-board@1.0.0.patch # the tube fix\n",
        );
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then('[i5] the patch reads back', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('patches: 1 declared, 1 read back ✔');
      });
    });

    when('[t2] pnpm leaves the patched package uninstalled', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({
          slug: 'gpi-patch-absent',
          linked: 'none',
          patch: { installed: "module.exports = 'tube';\n" },
        });
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then(
        '[i5] it fails loud, and names the absent package, not a git check',
        () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            'check: node_modules/wave-board is absent',
          );
          expect(result.stdout).not.toContain('git apply -R --check failed');
        },
      );
      then('the malfunction matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    /**
     * .what = a hunk that drops a line mid-file, with lead context and no trail context
     * .why  = pnpm applies such a hunk, yet a bare `git apply -R --check` anchors it at the end
     *         of the file and refuses it, so a patch that landed read as one that did not
     */
    const asTrailFreeTree = (input: { slug: string; installed: string }) => {
      const tree = genTree({
        slug: input.slug,
        linked: 'shared',
        patch: { installed: input.installed },
      });
      fs.writeFileSync(
        path.join(tree.root, 'patches', 'wave-board@1.0.0.patch'),
        [
          'diff --git a/index.js b/index.js',
          '--- a/index.js',
          '+++ b/index.js',
          '@@ -1,4 +1,3 @@',
          ' const crest = 1;',
          ' const peak = 2;',
          ' const swell = 3;',
          '-const barrel = 4;',
          '',
        ].join('\n'),
      );
      return tree;
    };

    when(
      '[t8] a hunk with no trail context landed mid-file, as pnpm applies it',
      () => {
        const result = useThen('it applies', () => {
          const tree = asTrailFreeTree({
            slug: 'gpi-patch-trailfree',
            installed:
              'const crest = 1;\nconst peak = 2;\nconst swell = 3;\nconst glass = 5;\n',
          });
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i5] the patch reads back', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('patches: 1 declared, 1 read back ✔');
        });
      },
    );

    when(
      '[t9] the same trail-free hunk, and the package lacks the patch',
      () => {
        const result = useThen('it refuses', () => {
          const tree = asTrailFreeTree({
            slug: 'gpi-patch-trailfree-bad',
            installed:
              'const crest = 1;\nconst peak = 2;\nconst swell = 3;\nconst barrel = 4;\nconst glass = 5;\n',
          });
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i5] it still fails loud as a malfunction', () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: a declared patch did not read back',
          );
          expect(result.stdout).toContain('git apply -R --check failed');
        });
      },
    );
  });

  given('[case21] a live tree linked by pnpm 10, now run by pnpm 11', () => {
    when('[t0] --mode apply runs with no consent', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-major', linked: 'shared' });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'], version: '11.0.2' }),
          tree,
        };
      });
      then('[i1] it exits 2 before pnpm runs, and names the consent', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain('pnpm: 10.24.0 → 11.0.2');
        expect(result.stderr).toContain(
          'rhx git.package.install --mode apply --purge allow',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] --purge allow runs', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-major-allowed', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply', '--purge', 'allow'],
          version: '11.0.2',
        });
      });
      then('it exits 0 with the purge confirm off', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain(
          'pnpm_config_confirm_modules_purge=false',
        );
      });
      then('the apply matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case29] a live tree whose node_modules has no .modules.yaml', () => {
    when('[t0] --mode apply runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-unreadable', linked: 'unreadable' });
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then(
        '[i1] an unreadable tree is live, and its relink owes consent',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain('no .modules.yaml');
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  // .note = a grain of catalog case=29 (an unreadable tree): its fresh boundary, d4 `none (dot metadata only)`
  given(
    '[case29.1] a node_modules with only dot metadata, as pnpm leaves for a tree with no dependencies',
    () => {
      // a tree with only the dot metadata real pnpm leaves for a tree with no dependencies
      const genDotOnlyTree = (input: {
        slug: string;
      }): ReturnType<typeof genTree> => {
        const tree = genTree({ slug: input.slug, linked: 'none' });
        fs.mkdirSync(path.join(tree.root, 'node_modules'));
        fs.writeFileSync(
          path.join(tree.root, 'node_modules', '.pnpm-workspace-state-v1.json'),
          '{}\n',
        );
        return tree;
      };

      when('[t1] the bare plan runs', () => {
        const result = useThen('it plans', () =>
          runVerb({
            tree: genDotOnlyTree({ slug: 'gpi-dot-only-plan' }),
            args: [],
          }),
        );
        then('[i1] the verb reads it as fresh: naught is linked', () => {
          // clamp: the dot metadata alone must never read as a live tree
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('tree: fresh (no package linked)');
          expect(result.stdout).not.toContain('purge');
        });
      });

      when('[t0] --mode apply runs', () => {
        const result = useThen('it installs', () =>
          runVerb({
            tree: genDotOnlyTree({ slug: 'gpi-dot-only' }),
            args: ['--mode', 'apply'],
          }),
        );
        then('[i1] naught is linked, so no purge is owed', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).not.toContain('purge');
        });
        then('the tree leaf says the apply linked it', () => {
          expect(result.stdout).toContain('tree: live (linked now)');
        });
        then('the apply matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      });
    },
  );

  // .note = a grain of catalog case=21 (a layout move): the virtual dir axis of d5 `moved`
  given('[case21.1] a live tree whose virtual store dir moves', () => {
    when(
      '[t0] .npmrc asks for a virtual store dir the tree was not linked with',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({
            slug: 'gpi-virtual',
            linked: 'shared',
            npmrc: 'virtual-store-dir=.vstore\n',
          });
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i1] a virtual store dir move owes consent', () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain(
            'virtual-store-dir: node_modules/.pnpm → .vstore',
          );
        });
        then('the refusal matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] pnpm-workspace.yaml names the dir the tree is linked with',
      () => {
        const result = useThen('it installs', () => {
          const tree = genTree({ slug: 'gpi-virtual-same', linked: 'shared' });
          fs.writeFileSync(
            path.join(tree.root, 'pnpm-workspace.yaml'),
            'virtualStoreDir: node_modules/.pnpm\n',
          );
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('naught moves, so no purge is owed', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).not.toContain('purge');
        });
      },
    );

    when('[t2] --purge allow runs on the move', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({
          slug: 'gpi-virtual-allow',
          linked: 'shared',
          npmrc: 'virtual-store-dir=.vstore\n',
        });
        return runVerb({ tree, args: ['--mode', 'apply', '--purge', 'allow'] });
      });
      then('[i1] the consent covers the move, with the confirm off', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain(
          'purge: allowed — this install would purge node_modules',
        );
        expect(result.record).toContain('--config.confirmModulesPurge=false');
      });
      then('the apply matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  // .note = a grain of catalog case=21 (a layout move): the node-linker axis of d5 `moved`
  given('[case21.2] a live tree whose node-linker moves', () => {
    when(
      '[t0] .npmrc asks for a node-linker the tree was not linked with',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({
            slug: 'gpi-linker',
            linked: 'shared',
            npmrc: 'node-linker=hoisted\n',
          });
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i1] a node-linker move owes consent', () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('node-linker: isolated → hoisted');
        });
        then('the refusal matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );

    when(
      '[t1] pnpm-workspace.yaml asks for a node-linker, quoted, and .npmrc names none',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-linker-ws', linked: 'shared' });
          fs.writeFileSync(
            path.join(tree.root, 'pnpm-workspace.yaml'),
            "nodeLinker: 'hoisted'\n",
          );
          return runVerb({ tree, args: ['--mode', 'apply'] });
        });
        then('[i1] the workspace node-linker is read, its quotes cut', () => {
          expect(result.exitCode).toBe(2);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain('node-linker: isolated → hoisted');
        });
        then('the refusal matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );
  });

  /**
   * .what = a PATH for one host fault: a find or mkdir wrapper ahead of the real tools, or a
   *         farm of every PATH tool but flock
   * .why  = each host fault is real on some machine (a read-only .temp, an unreadable subtree,
   *         a host with no util-linux) and no hermetic tree reaches it, so the wrapper returns
   *         the tool's own fault for one call and runs the real tool for every other
   * .mock = find (the alien scan alone), mkdir (one target alone), or flock (absent), via PATH
   */
  const genHostFaultPath = (input: {
    root: string;
    fault: 'find' | 'mkdir-claim' | 'mkdir-dir' | 'flock-absent';
  }): string => {
    const bin = path.join(input.root, '.temp', 'hostbin');
    fs.mkdirSync(bin, { recursive: true });
    const realOf = (tool: string): string =>
      spawnSync('bash', ['-c', `command -v ${tool}`], {
        encoding: 'utf-8',
      }).stdout.trim();
    const shims: Record<string, { tool: string; body: string }> = {
      find: {
        tool: 'find',
        body: `for arg in "$@"; do
  [[ "$arg" == "-newer" ]] && { echo "find: '$1/vendor': Permission denied" >&2; exit 1; }
done
exec REAL "$@"`,
      },
      'mkdir-claim': {
        tool: 'mkdir',
        body: `last="\${@: -1}"
if [[ "$1" != "-p" && "$last" == */install.claim ]]; then
  echo "mkdir: cannot create directory '$last': Read-only file system" >&2; exit 1
fi
exec REAL "$@"`,
      },
      'mkdir-dir': {
        tool: 'mkdir',
        body: `last="\${@: -1}"
if [[ "$1" == "-p" && "$last" == */.temp/git.package.install ]]; then
  echo "mkdir: cannot create directory '$last': No space left on device" >&2; exit 1
fi
exec REAL "$@"`,
      },
    };
    const shim = shims[input.fault];
    if (shim) {
      fs.writeFileSync(
        path.join(bin, shim.tool),
        `#!/usr/bin/env bash\n${shim.body.replace(/REAL/g, realOf(shim.tool))}\n`,
        { mode: 0o755 },
      );
      return `${bin}:${process.env.PATH}`;
    }

    // flock absent: link every tool on PATH into one dir, first dir wins, all but flock
    (process.env.PATH ?? '')
      .split(':')
      .filter((dir) => dir && fs.existsSync(dir))
      .forEach((dir) => {
        fs.readdirSync(dir).forEach((name) => {
          const link = path.join(bin, name);
          if (name === 'flock' || fs.existsSync(link)) return;
          fs.symlinkSync(path.join(dir, name), link);
        });
      });
    return bin;
  };

  // .note = a grain of catalog case=11 (a fault the caller did not cause): the host faults
  given('[case41] a host fault outside pnpm', () => {
    const claimOf = (input: { root: string }): string =>
      path.join(input.root, '.temp', 'git.package.install', 'install.claim');

    when('[t0] the alien scan cannot read the whole tree', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-host-find', linked: 'shared' });
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'rehearse'],
            env: { PATH: genHostFaultPath({ root: tree.root, fault: 'find' }) },
          }),
          tree,
        };
      });
      then('it exits 1 with the scan malfunction, on both streams', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: the alien scan could not read the whole tree, so the rehearse proves naught',
        );
        expect(result.stdout).toContain(
          "├─ why: find: '<tree>/vendor': Permission denied".replace(
            '<tree>',
            result.tree.root,
          ),
        );
        expect(result.stdout).not.toContain('find: find:');
        expect(result.stderr).toContain('💥 MalfunctionError:');
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1] the host will not let the verb make its claim', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-host-claim', linked: 'shared' });
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'apply'],
            env: {
              PATH: genHostFaultPath({ root: tree.root, fault: 'mkdir-claim' }),
            },
          }),
          tree,
        };
      });
      then('it exits 1 before pnpm runs, with the claim malfunction', () => {
        expect(result.exitCode).toBe(1);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '💥 MalfunctionError: the verb could not claim the tree',
        );
        expect(result.stdout).toContain(
          '├─ why: mkdir: cannot create directory',
        );
        expect(result.stdout).toContain('Read-only file system');
        expect(result.stdout).not.toContain('mkdir: mkdir:');
        expect(result.stderr).toContain('💥 MalfunctionError:');
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t2] the host will not let the verb make a dir it writes into',
      () => {
        const result = useThen('it refuses', () => {
          const tree = genTree({ slug: 'gpi-host-dir', linked: 'shared' });
          return {
            ...runVerb({
              tree,
              args: ['--mode', 'apply'],
              env: {
                PATH: genHostFaultPath({ root: tree.root, fault: 'mkdir-dir' }),
              },
            }),
            tree,
          };
        });
        then('it exits 1 before pnpm runs, with the dir malfunction', () => {
          expect(result.exitCode).toBe(1);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain(
            '💥 MalfunctionError: the verb could not make a dir it writes into',
          );
          expect(result.stdout).toContain(
            '├─ why: mkdir: cannot create directory',
          );
          expect(result.stdout).toContain('No space left on device');
          expect(result.stdout).not.toContain('mkdir: mkdir:');
          expect(result.stderr).toContain('💥 MalfunctionError:');
        });
        then('the refusal matches its snapshot', () => {
          expect(
            asMasked({ text: result.stdout, root: result.tree.root }),
          ).toMatchSnapshot();
        });
      },
    );

    when('[t3] a stale claim meets a host with no flock', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-host-flock', linked: 'shared' });
        const claim = claimOf({ root: tree.root });
        fs.mkdirSync(claim, { recursive: true });
        fs.writeFileSync(path.join(claim, 'pid'), `${spawnSync('true').pid}\n`);
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'apply'],
            env: {
              PATH: genHostFaultPath({
                root: tree.root,
                fault: 'flock-absent',
              }),
            },
          }),
          tree,
          claim,
        };
      });
      then(
        'it exits 1 before pnpm runs, and leaves the stale claim in place',
        () => {
          expect(result.exitCode).toBe(1);
          expect(result.record).toEqual('');
          expect(result.stdout).toContain(
            '💥 MalfunctionError: flock is absent, so a stale claim cannot be taken over safely',
          );
          expect(result.stderr).toContain('💥 MalfunctionError:');
          expect(fs.existsSync(result.claim)).toBe(true);
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case23] two calls on one tree at once', () => {
    // a claim as another call leaves it: its dir, and the pid of its owner
    const genClaim = (input: {
      tree: { root: string };
      owner: number | null;
    }): string => {
      const claim = path.join(
        input.tree.root,
        '.temp',
        'git.package.install',
        'install.claim',
      );
      fs.mkdirSync(claim, { recursive: true });
      if (input.owner !== null)
        fs.writeFileSync(path.join(claim, 'pid'), `${input.owner}\n`);
      return claim;
    };
    // a pid that once ran and has exited, so no live call owns it
    const deadPid = spawnSync('true').pid;

    when('[t0] an apply runs while a live call has claimed the tree', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-claim-live', linked: 'shared' });
        const claim = genClaim({ tree, owner: process.pid });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'] }),
          claim,
        };
      });
      then('[i8] it exits 2 before pnpm runs, and leaves the claim', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          `✋ ConstraintError: another install runs on this tree (pid ${process.pid})`,
        );
        expect(result.stderr).toContain('another install runs on this tree');
        expect(fs.existsSync(path.join(result.claim, 'pid'))).toBe(true);
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asSnap({ run: result }).split(String(process.pid)).join('<pid>'),
        ).toMatchSnapshot();
      });
    });

    when('[t1] a rehearse runs while a live call has claimed the tree', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-claim-rehearse', linked: 'shared' });
        genClaim({ tree, owner: process.pid });
        return runVerb({ tree, args: ['--mode', 'rehearse'] });
      });
      then('[i8] it exits 2 before the copy is made', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain('another install runs on this tree');
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asSnap({ run: result }).split(String(process.pid)).join('<pid>'),
        ).toMatchSnapshot();
      });
    });

    when('[t4] an apply finds a claim with no pid, past its grace', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-claim-nopid-old', linked: 'shared' });
        const claim = genClaim({ tree, owner: null });
        // a maker that died before it wrote its pid, a minute ago
        const past = new Date(Date.now() - 60_000);
        fs.utimesSync(claim, past, past);
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'] }),
          claim,
        };
      });
      then('[i8] it takes the claim over, installs, and releases it', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain('install');
        expect(fs.existsSync(result.claim)).toBe(false);
      });
    });

    when('[t5] an apply finds a claim with no pid, made this instant', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-claim-nopid-new', linked: 'shared' });
        const claim = genClaim({ tree, owner: null });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'] }),
          claim,
        };
      });
      then('[i8] it exits 2 before pnpm runs, and leaves the claim', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          'another install runs on this tree (pid unknown)',
        );
        expect(fs.existsSync(result.claim)).toBe(true);
      });
    });

    when('[t6] a stale claim whose takeover lock another call owns', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-claim-gate', linked: 'shared' });
        const claim = genClaim({ tree, owner: deadPid });
        // a peer takeover owns the kernel lock while this call runs
        const ready = path.join(tree.root, '.temp', 'lock.ready');
        const peer = spawn(
          'bash',
          [
            '-c',
            `exec 9>"${claim}.takeover.lock"; flock 9; touch "${ready}"; sleep 30`,
          ],
          { stdio: 'ignore' },
        );
        const deadline = Date.now() + 5_000;
        while (!fs.existsSync(ready) && Date.now() < deadline)
          spawnSync('sleep', ['0.05']);
        if (!fs.existsSync(ready))
          throw new MalfunctionError('the peer never took the lock', {
            hint: 'check that flock (util-linux) is on PATH',
          });
        const run = runVerb({ tree, args: ['--mode', 'apply'] });
        peer.kill('SIGKILL');
        return { ...run, claim };
      });
      then('[i8] it exits 2 before pnpm runs: one takeover at a time', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain('another install runs on this tree');
        expect(result.stderr).not.toContain('rmdir');
      });
      then('the stale claim is left to the peer that owns the lock', () => {
        expect(fs.existsSync(path.join(result.claim, 'pid'))).toBe(true);
      });
    });

    when('[t12] the apply is sent SIGTERM while pnpm runs', () => {
      const result = useThen('it waits for pnpm, then exits', async () => {
        const tree = genTree({ slug: 'gpi-claim-term', linked: 'shared' });
        const claim = path.join(
          tree.root,
          '.temp',
          'git.package.install',
          'install.claim',
        );
        const child = spawn('bash', [scriptPath, '--mode', 'apply'], {
          cwd: tree.root,
          stdio: 'ignore',
          env: {
            ...process.env,
            HOME: tree.home,
            GIT_PACKAGE_INSTALL_PNPM: path.join(tree.bin, 'pnpm'),
            STUB_PNPM_RECORD: tree.record,
            STUB_PNPM_OUTCOME: 'slow',
            STUB_PNPM_VERSION: '10.24.0',
            npm_config_confirm_modules_purge: '',
            pnpm_config_confirm_modules_purge: '',
          },
        });
        const closed = new Promise<number | null>((done) =>
          child.on('close', (code, signal) =>
            done(code ?? (signal ? 143 : null)),
          ),
        );
        // wait for pnpm to start, then signal the verb alone, as a harness timeout does
        const deadline = Date.now() + 5_000;
        while (
          !(
            fs.existsSync(tree.record) &&
            fs.readFileSync(tree.record, 'utf-8').includes('argv:')
          ) &&
          Date.now() < deadline
        )
          spawnSync('sleep', ['0.05']);
        if (!fs.existsSync(tree.record))
          throw new MalfunctionError('the stub pnpm never started', {
            hint: 'read the verb output by hand: rhx git.package.install --mode apply',
          });
        child.kill('SIGTERM');
        const exitCode = await closed;
        return {
          exitCode,
          record: fs.readFileSync(tree.record, 'utf-8'),
          claimLeft: fs.existsSync(claim),
        };
      });
      then(
        '[i8] the claim stays while pnpm runs, so no second install interleaves',
        () => {
          expect(result.record).toContain('claim: kept');
          expect(result.record).toContain('done: slow');
        },
      );
      then(
        'the verb exits on the signal once pnpm ends, and frees the claim',
        () => {
          expect(result.exitCode).toBe(143);
          expect(result.claimLeft).toBe(false);
        },
      );
    });

    when('[t11] a takeover lock file left by a call that died', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-claim-gate-dead', linked: 'shared' });
        const claim = genClaim({ tree, owner: deadPid });
        // a lock file whose owner exited: the kernel already freed it
        fs.writeFileSync(`${claim}.takeover.lock`, '');
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then('[i8] a gate never goes stale: the takeover proceeds', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toContain('install');
      });
    });

    when('[t8] an apply that a guard would refuse meets a live claim', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-claim-first', linked: 'shared' });
        genClaim({ tree, owner: process.pid });
        return runVerb({ tree, args: ['--mode', 'apply', '--birth'] });
      });
      then(
        '[i8] the claim is checked before the tree is read or guarded',
        () => {
          expect(result.exitCode).toBe(2);
          expect(result.stdout).toContain('another install runs on this tree');
          expect(result.stdout).not.toContain("run only at a tree's birth");
        },
      );
    });

    when('[t9] a rehearse finds a copy a prior rehearse kept', () => {
      const result = useThen('it rehearses', () => {
        const tree = genTree({ slug: 'gpi-sweep', linked: 'shared' });
        const kept = path.join(
          tree.root,
          '.temp',
          'git.package.install',
          'rehearse.19700101T000000Z.1',
        );
        fs.mkdirSync(kept, { recursive: true });
        return {
          ...runVerb({ tree, args: ['--mode', 'rehearse'] }),
          kept,
        };
      });
      then('[i8] under the claim it sweeps the kept copy', () => {
        expect(result.exitCode).toBe(0);
        expect(fs.existsSync(result.kept)).toBe(false);
      });
    });

    when('[t10] a rehearse whose pnpm faults', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-rehearse-fault', linked: 'shared' });
        return {
          ...runVerb({
            tree,
            args: ['--mode', 'rehearse'],
            outcome: 'fetch503',
          }),
          dir: path.join(tree.root, '.temp', 'git.package.install'),
          tree,
        };
      });
      then('it exits 1 and leaves no copy behind', () => {
        expect(result.exitCode).toBe(1);
        expect(
          fs
            .readdirSync(result.dir)
            .filter((name) => name.startsWith('rehearse.')),
        ).toEqual([]);
      });
      then('the fault names the copy it ran in, on both streams', () => {
        expect(result.stdout).toContain('💥 MalfunctionError:');
        expect(result.stdout).toContain('ran (in the copy)');
        expect(result.stdout).toContain('in the copy)');
        expect(result.stderr).toContain('💥 MalfunctionError:');
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t13] a rehearse whose declared patch fails to read back', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({
          slug: 'gpi-rehearse-patch-bad',
          linked: 'shared',
          patch: { installed: "module.exports = 'wave';\n" },
        });
        return { ...runVerb({ tree, args: ['--mode', 'rehearse'] }), tree };
      });
      then(
        '[i5] it fails loud as a malfunction, and the real tree stays untouched',
        () => {
          expect(result.exitCode).toBe(1);
          expect(result.stdout).toContain(
            '💥 MalfunctionError: a declared patch did not read back',
          );
          expect(result.stdout).toContain('real tree: untouched ✔');
          expect(result.stdout).toContain('(in the copy)');
          expect(result.stderr).toContain('a declared patch did not read back');
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t7] the claim passes to another call while this apply runs', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-claim-passed', linked: 'shared' });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'], outcome: 'reclaim' }),
          claim: path.join(
            tree.root,
            '.temp',
            'git.package.install',
            'install.claim',
          ),
        };
      });
      then("[i8] its exit leaves the other call's claim in place", () => {
        expect(result.exitCode).toBe(0);
        expect(
          fs.readFileSync(path.join(result.claim, 'pid'), 'utf-8').trim(),
        ).toEqual('999999');
      });
    });

    when('[t2] an apply finds a claim whose owner has exited', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-claim-stale', linked: 'shared' });
        const claim = genClaim({ tree, owner: deadPid });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'] }),
          claim,
        };
      });
      then(
        '[i8] it takes the stale claim over, installs, and releases it',
        () => {
          expect(result.exitCode).toBe(0);
          expect(result.record).toContain('install');
          expect(fs.existsSync(result.claim)).toBe(false);
        },
      );
    });

    when('[t3] a plain apply runs on an unclaimed tree', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-claim-none', linked: 'shared' });
        return {
          ...runVerb({ tree, args: ['--mode', 'apply'] }),
          claim: path.join(
            tree.root,
            '.temp',
            'git.package.install',
            'install.claim',
          ),
        };
      });
      then('[i8] it leaves no claim behind', () => {
        expect(result.exitCode).toBe(0);
        expect(fs.existsSync(result.claim)).toBe(false);
      });
    });
  });

  given('[case36] the render lib is absent beside the verb', () => {
    when('[t0] the verb runs with no output.sh', () => {
      const result = useThen('it fails loud', () => {
        const tree = genTree({ slug: 'gpi-no-lib', linked: 'shared' });
        // a copy of the verb alone, with no render lib beside it
        const lone = path.join(tree.root, '.temp', 'lone');
        fs.mkdirSync(lone, { recursive: true });
        fs.copyFileSync(scriptPath, path.join(lone, 'git.package.install.sh'));
        const run = spawnSync(
          'bash',
          [path.join(lone, 'git.package.install.sh'), '--mode', 'plan'],
          { cwd: tree.root, encoding: 'utf-8' },
        );
        return {
          exitCode: run.status ?? 1,
          stdout: run.stdout ?? '',
          stderr: run.stderr ?? '',
          tree,
        };
      });
      then('it exits 1 with a qualified header that names the lib', () => {
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toContain(
          '💥 MalfunctionError: git.package.install could not load its render lib',
        );
        expect(result.stdout).toContain('output.sh');
        expect(result.stderr).toContain('💥 MalfunctionError:');
      });
      then('the fault matches its snapshot', () => {
        expect(
          asMasked({ text: result.stdout, root: result.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case31] a purge the verb did not predict', () => {
    when('[t0] pnpm aborts on it with no tty', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-abort', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply'],
          outcome: 'abort-purge',
        });
      });
      then('[i1] the abort reads as a consent refusal, never a prompt', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          '✋ ConstraintError: pnpm would purge node_modules',
        );
        expect(result.stdout).toContain(
          'rhx git.package.install --mode apply --purge allow',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case27] consent to a purge where naught would purge', () => {
    when(
      '[t0] --mode apply --purge allow runs on a tree with no purge cause',
      () => {
        const result = useThen('it installs', () => {
          const tree = genTree({
            slug: 'gpi-consent-naught',
            linked: 'shared',
          });
          return runVerb({
            tree,
            args: ['--mode', 'apply', '--purge', 'allow'],
          });
        });
        then('it says the consent found naught to purge', () => {
          expect(result.exitCode).toBe(0);
          expect(result.stdout).toContain('purge: allowed (naught to purge)');
        });
        then('the apply matches its snapshot', () => {
          expect(asSnap({ run: result })).toMatchSnapshot();
        });
      },
    );
  });

  // .note = a grain of catalog case=16 (a bad flag value): the --purge flag
  given('[case16.1] a value outside the set for --purge', () => {
    when('[t0] --purge ask runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-purge-ask', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'apply', '--purge', 'ask'] });
      });
      then('it exits 2 before pnpm runs, and names the one valid value', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain('--purge must be allow, got: ask');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case15] --force on a tree with no purge cause', () => {
    when('[t0] --mode apply --force runs', () => {
      const result = useThen('it installs', () => {
        const tree = genTree({ slug: 'gpi-force', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'apply', '--force'] });
      });
      then('[F3] --force passes through to pnpm', () => {
        expect(result.exitCode).toBe(0);
        expect(result.record).toMatch(/argv: install .* --force/);
      });
      then('the apply matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case16] a bad input', () => {
    when('[t0] --store has a value outside its set', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-bad-flag', linked: 'shared' });
        return runVerb({ tree, args: ['--store', 'shared'] });
      });
      then('it exits 2 and names the valid values', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          '--store must be kept or tree, got: shared',
        );
        expect(result.stderr).toContain(
          '--store must be kept or tree, got: shared',
        );
        expect(result.stdout).toMatchSnapshot();
      });
      then(
        'the fix stays a plan, as the caller asked, and never names an apply',
        () => {
          expect(result.stdout).toContain(
            'rhx git.package.install --mode plan --store tree',
          );
          expect(result.stdout).not.toContain('--mode apply');
        },
      );
    });

    when('[t5] a bad value sits among other flags', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-bad-among', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--scripts', 'off'],
        });
      });
      then('it exits 2 before pnpm runs, and names the one valid value', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain('--scripts must be on, got: off');
      });
      then(
        'the fix is the caller command with only the bad value swapped',
        () => {
          expect(result.stdout).toContain(
            'rhx git.package.install --mode apply --lock refresh --scripts on',
          );
        },
      );
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t6] --mode has a typo, beside a valid flag', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-bad-mode', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'aplly', '--store', 'tree'] });
      });
      then('it exits 2, and the fix keeps the valid flag', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '--mode must be plan, rehearse, or apply, got: aplly',
        );
        expect(result.stdout).toContain(
          'rhx git.package.install --mode apply --store tree',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t1] an unknown argument is passed', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-unknown', linked: 'shared' });
        return runVerb({ tree, args: ['--wipe'] });
      });
      then('it exits 2 and points at --help', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain('unknown argument: --wipe');
        expect(result.stdout).toContain('rhx git.package.install --help');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t2] a value flag comes last, with no value', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-no-value', linked: 'shared' });
        return runVerb({ tree, args: ['--mode', 'apply', '--store'] });
      });
      then('it exits 2 before pnpm runs and points at --help', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '✋ ConstraintError: --store needs a value',
        );
        expect(result.stderr).toContain('rhx git.package.install --help');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t3] the verb runs outside a git repo', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-no-repo', linked: 'shared' });
        fs.rmSync(path.join(tree.root, '.git'), { recursive: true });
        return runVerb({
          tree,
          args: ['--mode', 'apply'],
          env: { GIT_CEILING_DIRECTORIES: path.dirname(tree.root) },
        });
      });
      then('it exits 2 before pnpm runs, with the cause git gave', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '✋ ConstraintError: not inside a git repo (fatal: not a git repository',
        );
        expect(result.stderr).toContain('not inside a git repo');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t4] the tree root has no package.json', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-no-manifest', linked: 'shared' });
        fs.rmSync(path.join(tree.root, 'package.json'));
        return runVerb({ tree, args: ['--mode', 'apply'] });
      });
      then('it exits 2 before pnpm runs', () => {
        expect(result.exitCode).toBe(2);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '✋ ConstraintError: no package.json at the tree root',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case17] pnpm absent from PATH', () => {
    when('[t0] the verb runs', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-no-pnpm', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply'],
          pnpm: 'pnpm-absent-surfboard',
        });
      });
      then('it exits 2 and names the fix', () => {
        expect(result.exitCode).toBe(2);
        expect(result.stdout).toContain(
          '✋ ConstraintError: pnpm is required but not on PATH',
        );
        expect(result.stderr).toContain('pnpm is required but not on PATH');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });

    when('[t1] the pnpm on PATH answers --version with no version', () => {
      const result = useThen('it refuses', () => {
        const tree = genTree({ slug: 'gpi-pnpm-mute', linked: 'shared' });
        return runVerb({
          tree,
          args: ['--mode', 'apply'],
          version: 'corepack: no pnpm here',
        });
      });
      then('it exits 1 before pnpm installs, and names the check', () => {
        expect(result.exitCode).toBe(1);
        expect(result.record).toEqual('');
        expect(result.stdout).toContain(
          '💥 MalfunctionError: pnpm --version did not answer with a version',
        );
        expect(result.stderr).toContain('ask the human to repair the pnpm at');
      });
      then('the malfunction matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  given('[case33] a human asks for help', () => {
    when('[t0] --help runs', () => {
      const result = useThen('it explains', () => {
        const tree = genTree({ slug: 'gpi-help', linked: 'shared' });
        return runVerb({ tree, args: ['--help'] });
      });
      then('it names usage, inputs, and examples', () => {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain('usage:');
        expect(result.stdout).toContain('inputs:');
        expect(result.stdout).toContain('examples:');
        expect(result.stdout).toContain(
          'a pass-through to `pnpm install --force`',
        );
      });
      then('the help matches its snapshot', () => {
        expect(asSnap({ run: result })).toMatchSnapshot();
      });
    });
  });

  /**
   * .what = the verb against the real pnpm on PATH, on a tree with no dependencies
   * .why  = the stub proves the call the verb composes; this proves pnpm accepts that
   *         call: the lock flags, the --store-dir root, and the purge confirm off with
   *         no tty. a tree with no dependencies fetches naught, so the case runs offline
   */
  // .note = a grain of catalog cases 2, 3, 7 on the real pnpm, not a catalog case of its own
  given('[case34] real pnpm, a tree whose dependencies are local', () => {
    const realPnpm = spawnSync('bash', ['-c', 'command -v pnpm'], {
      encoding: 'utf-8',
    }).stdout.trim();

    // a tree whose package.json declares no dependencies, and no lock yet
    const genBareTree = (input: { slug: string }) => {
      if (!realPnpm)
        throw new ConstraintError('[case34] needs pnpm on PATH', {
          hint: 'ask the human to install the pnpm that package.json pins',
        });
      const tree = genTree({ slug: input.slug, linked: 'none' });

      // local packages, so pnpm links through its store with no network
      ['wave-board', 'tide-pool'].map((name) => {
        const dir = path.join(tree.root, 'vendor', name);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'package.json'),
          JSON.stringify({ name, version: '1.0.0' }, null, 2),
        );
        fs.writeFileSync(
          path.join(dir, 'index.js'),
          "module.exports = 'tube';\n",
        );
      });
      fs.writeFileSync(
        path.join(tree.root, 'package.json'),
        JSON.stringify(
          {
            name: 'surf-shop',
            version: '1.0.0',
            packageManager,
            dependencies: { 'wave-board': 'file:./vendor/wave-board' },
          },
          null,
          2,
        ),
      );
      fs.rmSync(path.join(tree.root, 'pnpm-lock.yaml'));
      // its own workspace root, so pnpm never climbs into an outer repo
      fs.writeFileSync(path.join(tree.root, 'pnpm-workspace.yaml'), '');
      return tree;
    };
    // the pnpm this repo pins, so corepack resolves the same pnpm in the bare tree
    const packageManager: string = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'),
    ).packageManager;

    // corepack keeps its pnpm under the real HOME; the tree's HOME has none
    const env = {
      npm_config_update_notifier: 'false',
      COREPACK_HOME:
        process.env.COREPACK_HOME ??
        path.join(process.env.HOME ?? '', '.cache', 'node', 'corepack'),
    };
    // the snapshot form of a real pnpm run: its time and its version in the summary line are masked
    // .note = the version is the pin package.json declares, so a pin bump never drifts this render
    const asRealSnap = (input: {
      run: { stdout: string; root: string };
    }): string =>
      asSnap(input)
        .replace(/\b\d+(\.\d+)?m?s\b/g, '<time>')
        .replace(/pnpm v\d+\.\d+\.\d+/g, 'pnpm v<version>');

    // .note = pnpm writes .modules.yaml as yaml or, from 10.3x, as json; the yaml parse reads both
    const readStoreDir = (input: { root: string }): string =>
      String(
        parseYaml(
          fs.readFileSync(
            path.join(input.root, 'node_modules', '.modules.yaml'),
            'utf-8',
          ),
        )?.storeDir ?? '',
      );

    when('[t0] a lock refresh, a frozen apply, then a stale lock', () => {
      const result = useThen('it runs three times', () => {
        const tree = genBareTree({ slug: 'gpi-real-lock' });
        const refresh = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--store', 'tree'],
          pnpm: realPnpm,
          env,
        });
        const frozen = runVerb({
          tree,
          args: ['--mode', 'apply'],
          pnpm: realPnpm,
          env,
        });
        fs.writeFileSync(
          path.join(tree.root, 'package.json'),
          JSON.stringify(
            {
              name: 'surf-shop',
              version: '1.0.0',
              packageManager,
              dependencies: {
                'wave-board': 'file:./vendor/wave-board',
                'tide-pool': 'file:./vendor/tide-pool',
              },
            },
            null,
            2,
          ),
        );
        const stale = runVerb({
          tree,
          args: ['--mode', 'apply'],
          pnpm: realPnpm,
          env,
        });
        return { tree, refresh, frozen, stale };
      });
      then('the refresh writes a lock and links the tree store', () => {
        expect(result.refresh.exitCode).toBe(0);
        expect(
          fs.existsSync(path.join(result.tree.root, 'pnpm-lock.yaml')),
        ).toBe(true);
        expect(readStoreDir({ root: result.tree.root })).toContain(
          `${result.tree.root}/.temp/pnpm.store`,
        );
      });
      then('[F12] the frozen apply keeps that store, no purge', () => {
        expect(result.frozen.exitCode).toBe(0);
        expect(result.frozen.stdout).not.toContain('purge');
      });
      then(
        'pnpm refuses the stale lock, and the verb names the refresh',
        () => {
          expect(result.stale.exitCode).toBe(2);
          expect(result.stale.stdout).toContain('ERR_PNPM_OUTDATED_LOCKFILE');
          expect(result.stale.stdout).toContain(
            'rhx git.package.install --mode apply --lock refresh',
          );
        },
      );
      then('each real render matches its snapshot', () => {
        expect({
          refresh: asRealSnap({ run: result.refresh }),
          frozen: asRealSnap({ run: result.frozen }),
          stale: asRealSnap({ run: result.stale }),
        }).toMatchSnapshot();
      });
    });

    when('[t1] a store move on a live tree, with no tty', () => {
      const result = useThen('it runs twice', () => {
        const tree = genBareTree({ slug: 'gpi-real-move' });
        const elsewhere = path.join(tree.root, '.temp', 'elsewhere.store');
        // setup: link the tree to another store, with pnpm itself
        const setup = spawnSync(
          realPnpm,
          ['install', '--no-frozen-lockfile', '--store-dir', elsewhere],
          {
            cwd: tree.root,
            encoding: 'utf-8',
            input: '',
            env: {
              ...process.env,
              ...asHermeticHomeEnv({ home: tree.home }),
              ...env,
            },
          },
        );
        if (setup.status !== 0)
          throw new MalfunctionError('[case34] setup pnpm install failed', {
            status: setup.status,
            stderr: setup.stderr,
          });
        const refused = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree'],
          pnpm: realPnpm,
          env,
        });
        const storeAfterRefusal = readStoreDir({ root: tree.root });
        const allowed = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
          pnpm: realPnpm,
          env,
        });
        return { tree, elsewhere, refused, storeAfterRefusal, allowed };
      });
      then('[i1] with no consent the verb refuses, and the link stays', () => {
        expect(result.refused.exitCode).toBe(2);
        expect(result.storeAfterRefusal).toContain(result.elsewhere);
      });
      then(
        '[i4] with consent pnpm moves the store with no prompt and no abort',
        () => {
          expect(result.allowed.exitCode).toBe(0);
          expect(result.allowed.stdout).not.toContain('ERR_PNPM_ABORTED');
          expect(readStoreDir({ root: result.tree.root })).toContain(
            `${result.tree.root}/.temp/pnpm.store`,
          );
        },
      );
      then('each real render matches its snapshot', () => {
        expect({
          refused: asRealSnap({ run: result.refused }),
          allowed: asRealSnap({ run: result.allowed }),
        }).toMatchSnapshot();
      });
    });
  });
});

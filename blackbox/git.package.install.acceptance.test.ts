import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as path from 'path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';
import { parse as parseYaml } from 'yaml';

/**
 * .what = acceptance journey for `rhx git.package.install`, via the BUILT skill and real pnpm
 * .why = the integration suite runs the src verb against a stub pnpm; this suite runs the dist
 *        artifact a clone runs, against the pnpm this repo pins, so every critipath of a tree's
 *        first day is proven end to end: plan, birth on its own store, plan again, rehearse,
 *        apply, and a stale lock
 *
 * .note = the tree's dependencies are local `file:` packages, so pnpm links through its store
 *         with no network and the journey runs offline
 */

// the built verb, the artifact a clone runs
const VERB_PATH = path.join(
  process.cwd(),
  'dist/domain.roles/mechanic/skills/git.package.install/git.package.install.sh',
);

// the pnpm this repo pins, so corepack resolves the same pnpm in the journey tree
const PACKAGE_MANAGER: string = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'),
).packageManager;

/**
 * .what = a fresh git tree with two local packages, one declared, and no lock
 * .why = a fresh worktree beside a live peer is the tree the verb exists for (vision case=9)
 */
const genJourneyTree = (input: {
  slug: string;
}): { root: string; home: string } => {
  const root = fs.realpathSync(genTempDir({ slug: input.slug, git: true }));
  const home = path.join(root, '.temp', 'home');
  fs.mkdirSync(home, { recursive: true });

  // local packages, so pnpm links through its store with no network
  ['wave-board', 'tide-pool'].forEach((name) => {
    const dir = path.join(root, 'vendor', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name, version: '1.0.0' }, null, 2),
    );
    fs.writeFileSync(path.join(dir, 'index.js'), "module.exports = 'tube';\n");
  });
  setDependencies({ root, names: ['wave-board'] });

  // its own workspace root, so pnpm never climbs into an outer repo
  fs.writeFileSync(path.join(root, 'pnpm-workspace.yaml'), '');
  return { root, home };
};

/**
 * .what = write the tree's package.json with the named local dependencies
 * .why = a dependency added after the lock was written is the stale-lock journey
 */
const setDependencies = (input: { root: string; names: string[] }): void => {
  const dependencies = Object.fromEntries(
    input.names.map((name) => [name, `file:./vendor/${name}`]),
  );
  fs.writeFileSync(
    path.join(input.root, 'package.json'),
    JSON.stringify(
      {
        name: 'surf-shop',
        version: '1.0.0',
        packageManager: PACKAGE_MANAGER,
        // a root lifecycle hook that leaves one mark per run, so a test can count when hooks ran
        scripts: { postinstall: 'echo ran >> hooks.log' },
        dependencies,
      },
      null,
      2,
    ),
  );
};

/**
 * .what = run the built verb in the journey tree, as a clone runs it: piped stdin, no tty
 * .why = a 'y' on stdin proves no prompt reads it
 */
const runVerb = (input: {
  tree: { root: string; home: string };
  args: string[];
  env?: Record<string, string>;
}): { stdout: string; stderr: string; code: number } => {
  const result = spawnSync('bash', [VERB_PATH, ...input.args], {
    cwd: input.tree.root,
    encoding: 'utf-8',
    input: 'y\n',
    env: {
      ...process.env,
      HOME: input.tree.home,
      // pnpm reads its default store dir from these before HOME; pin them into the tree, so
      // no run reaches the human's shared store (rule.require.hermetic-tests)
      PNPM_HOME: path.join(input.tree.home, '.local', 'share', 'pnpm'),
      XDG_DATA_HOME: path.join(input.tree.home, '.local', 'share'),
      XDG_CACHE_HOME: path.join(input.tree.home, '.cache'),
      XDG_CONFIG_HOME: path.join(input.tree.home, '.config'),
      npm_config_update_notifier: 'false',
      // corepack keeps its pnpm under the real HOME; the tree's HOME has none
      COREPACK_HOME:
        process.env.COREPACK_HOME ??
        path.join(process.env.HOME ?? '', '.cache', 'node', 'corepack'),
      ...input.env,
    },
  });
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    code: result.status ?? 1,
  };
};

/**
 * .what = the snapshot form of one run: the tree path, run id, and pnpm's time masked
 * .why = a snapshot reads the same each run
 */
const asSnap = (input: { text: string; root: string }): string =>
  input.text
    .split(input.root)
    .join('<tree>')
    .replace(/\d{8}T\d{6}Z(\.\d+)?/g, '<stamp>')
    .replace(/\b\d+(\.\d+)?m?s\b/g, '<time>')
    // the pnpm pin lives in package.json, which another change owns; a bump must not redden each snap
    .replace(/pnpm v\d+\.\d+\.\d+/g, 'pnpm v<pin>')
    // pnpm names its layout dir for its major; a major bump must not redden each snap either
    .replace(/(pnpm\.store|pnpm\/store)\/v\d+\b/g, '$1/v<major>');

// the marks the tree's postinstall hook left, one per run of the hook
const countHookMarks = (input: { root: string }): number => {
  const log = path.join(input.root, 'hooks.log');
  if (!fs.existsSync(log)) return 0;
  return fs
    .readFileSync(log, 'utf-8')
    .split('\n')
    .filter((line) => line === 'ran').length;
};

// one top-level value a real pnpm wrote into the tree's .modules.yaml
// .note = pnpm writes it as yaml or, from 10.3x, as json; the yaml parse reads both
const readModulesLine = (input: { root: string; key: string }): string =>
  String(
    parseYaml(
      fs.readFileSync(
        path.join(input.root, 'node_modules', '.modules.yaml'),
        'utf-8',
      ),
    )?.[input.key] ?? '',
  );

// the storeDir a real pnpm wrote into the tree's .modules.yaml
const readStoreDir = (input: { root: string }): string =>
  readModulesLine({ root: input.root, key: 'storeDir' });

// the whole .modules.yaml a real pnpm wrote, so a peer's record compares byte for byte
const readModulesFile = (input: { root: string }): string =>
  fs.readFileSync(
    path.join(input.root, 'node_modules', '.modules.yaml'),
    'utf-8',
  );

// every path under a dir, dirs included, sorted; a write into the dir changes the list
const listFiles = (input: { dir: string }): string[] => {
  if (!fs.existsSync(input.dir)) return [];
  return fs
    .readdirSync(input.dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = path.join(input.dir, entry.name);
      if (entry.isDirectory()) return [full, ...listFiles({ dir: full })];
      return [full];
    })
    .sort();
};

/**
 * .what = a cp wrapper on PATH: `cp -al` on the named file fails with EMLINK, every other call is the real cp
 * .why  = a filesystem caps a file's hard links (ext4: 65000); pnpm's store links a popular file into
 *         every project, so a real tree meets the cap. no hermetic tree reaches 65000 links, so the
 *         wrapper returns the exact fault a capped filesystem returns
 * .mock = cp, for one file of one `cp -al` call; pnpm, git, and the verb stay real
 */
const genLinkLimitCp = (input: { root: string }): string => {
  const realCp =
    spawnSync('bash', ['-c', 'command -v cp'], {
      encoding: 'utf-8',
    }).stdout.trim() || '/bin/cp';
  const bin = path.join(input.root, '.temp', 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(
    path.join(bin, 'cp'),
    `#!/usr/bin/env bash
if [[ "$1" == "-al" && -n "$STUB_CP_LIMIT" ]]; then
  echo "call: $3" >> "$STUB_CP_LOG"
  ${realCp} -al "$2" "$3" || exit $?
  target="$3/$STUB_CP_LIMIT"
  if [[ -e "$target" ]]; then
    echo "limit: $target" >> "$STUB_CP_LOG"
    rm -f "$target"
    echo "cp: cannot create hard link '$target' to '$2/$STUB_CP_LIMIT': Too many links" >&2
    exit 1
  fi
  exit 0
fi
exec ${realCp} "$@"
`,
    { mode: 0o755 },
  );
  return bin;
};

describe('git.package.install (acceptance)', () => {
  // .note = vision case=10 (a clone's first day); its [tn] walk catalog entries 1, 7, 8, 24, 35
  given('[case1] a fresh tree, its first day, on real pnpm', () => {
    const journey = useBeforeAll(async () => {
      // the built verb and a real pnpm are this suite's inputs; absent either, it fails loud
      if (!fs.existsSync(VERB_PATH))
        throw new ConstraintError('the built verb is absent', {
          path: VERB_PATH,
          hint: 'run: npm run build',
        });
      const pnpm = spawnSync('bash', ['-c', 'command -v pnpm'], {
        encoding: 'utf-8',
      }).stdout.trim();
      if (!pnpm)
        throw new ConstraintError('this journey needs pnpm on PATH', {
          hint: 'ask the human to install the pnpm that package.json pins',
        });

      // walk the day in order: each step reads the tree the step before left
      const tree = genJourneyTree({ slug: 'gpi-acceptance-day-one' });
      const help = runVerb({ tree, args: ['--help'] });
      const planFresh = runVerb({ tree, args: [] });
      const planRefresh = runVerb({
        tree,
        args: ['--mode', 'plan', '--lock', 'refresh'],
      });
      // the plans' footprint, read before any later step writes the tree
      const afterPlans = {
        modules: fs.existsSync(path.join(tree.root, 'node_modules')),
        lock: fs.existsSync(path.join(tree.root, 'pnpm-lock.yaml')),
      };
      const birth = runVerb({
        tree,
        args: [
          '--mode',
          'apply',
          '--lock',
          'refresh',
          '--store',
          'tree',
          '--birth',
        ],
      });
      const storeAfterBirth = readStoreDir({ root: tree.root });
      const hooksAfterBirth = countHookMarks({ root: tree.root });
      const planLive = runVerb({ tree, args: [] });
      const rehearse = runVerb({ tree, args: ['--mode', 'rehearse'] });
      const apply = runVerb({ tree, args: ['--mode', 'apply'] });
      const hooksAfterApply = countHookMarks({ root: tree.root });
      setDependencies({ root: tree.root, names: ['wave-board', 'tide-pool'] });
      const stale = runVerb({ tree, args: ['--mode', 'apply'] });
      // the fix the stale-lock refusal prints, run as printed
      const recover = runVerb({
        tree,
        args: ['--mode', 'apply', '--lock', 'refresh'],
      });
      const recoverLinked = fs.existsSync(
        path.join(tree.root, 'node_modules', 'tide-pool'),
      );
      const recoverLock = fs.readFileSync(
        path.join(tree.root, 'pnpm-lock.yaml'),
        'utf-8',
      );
      return {
        tree,
        help,
        planFresh,
        planRefresh,
        afterPlans,
        birth,
        storeAfterBirth,
        hooksAfterBirth,
        hooksAfterApply,
        planLive,
        rehearse,
        apply,
        stale,
        recover,
        recoverLinked,
        recoverLock,
      };
    });

    when('[t0] --help runs', () => {
      then('it explains usage, inputs, and examples', () => {
        expect(journey.help.code).toBe(0);
        expect(journey.help.stdout).toContain('--mode');
        expect(journey.help.stdout).toContain('--purge');
      });
      then('the help matches its snapshot', () => {
        expect(journey.help.stdout).toMatchSnapshot();
      });
    });

    when('[t1] the bare plan runs on the fresh tree, which has no lock', () => {
      then('it refuses the frozen install and names the refresh plan', () => {
        expect(journey.planFresh.code).toBe(2);
        expect(journey.planFresh.stdout).toContain('pnpm-lock.yaml is absent');
        expect(journey.planFresh.stderr).toContain(
          'rhx git.package.install --mode plan --lock refresh',
        );
        // the fix label promises no write the plan command cannot make
        expect(journey.planFresh.stdout).toContain(
          'fix: refresh the lock; once an apply writes it, stage it with package.json',
        );
        expect(journey.afterPlans.modules).toBe(false);
      });
      then('the refusal matches its snapshot', () => {
        expect(
          asSnap({ text: journey.planFresh.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t1.1] the named refresh plan runs', () => {
      then(
        'it plans, runs naught, and offers the birth on the tree store',
        () => {
          expect(journey.planRefresh.code).toBe(0);
          expect(journey.planRefresh.stdout).toContain('mode: plan');
          expect(journey.planRefresh.stdout).toContain('--store tree --birth');
          expect(journey.afterPlans.lock).toBe(false);
          expect(journey.afterPlans.modules).toBe(false);
        },
      );
      then('the plan matches its snapshot', () => {
        expect(
          asSnap({ text: journey.planRefresh.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] the birth runs: a fresh lock, the tree store, hooks on', () => {
      then('it writes the lock and links the tree store', () => {
        expect(journey.birth.code).toBe(0);
        expect(
          fs.existsSync(path.join(journey.tree.root, 'pnpm-lock.yaml')),
        ).toBe(true);
        expect(journey.storeAfterBirth).toContain(
          `${journey.tree.root}/.temp/pnpm.store`,
        );
        expect(journey.birth.stdout).toContain('scripts: on (birth)');
      });
      then('the tree hooks ran once, on real pnpm', () => {
        expect(journey.hooksAfterBirth).toBe(1);
      });
      then('the birth matches its snapshot', () => {
        expect(
          asSnap({ text: journey.birth.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] the plan runs on the live tree', () => {
      then('it keeps the tree store and predicts no purge', () => {
        expect(journey.planLive.code).toBe(0);
        expect(journey.planLive.stdout).toContain('(linked today)');
        expect(journey.planLive.stdout).toContain('.temp/pnpm.store');
        expect(journey.planLive.stdout).not.toContain('needs consent');
      });
      then('the plan matches its snapshot', () => {
        expect(
          asSnap({ text: journey.planLive.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t4] the rehearse runs', () => {
      then('[i3] it proves the real tree untouched', () => {
        expect(journey.rehearse.code).toBe(0);
        expect(journey.rehearse.stdout).toContain('real tree: untouched ✔');
      });
      then(
        'the store leaf reads as in the plan, and the cold fetch has its own leaf',
        () => {
          expect(journey.rehearse.stdout).toContain('├─ store: kept → ');
          expect(journey.rehearse.stdout).toContain(
            "├─ copy fetch: cold, into the copy's own dir (a full relink)",
          );
        },
      );
      then('the rehearse matches its snapshot', () => {
        expect(
          asSnap({ text: journey.rehearse.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t5] the bare apply runs', () => {
      then('[i4] it converges headless, with no purge', () => {
        expect(journey.apply.code).toBe(0);
        expect(journey.apply.stdout).not.toContain('purge: allowed');
      });
      then(
        'the tree hooks never ran again: the plan, rehearse, and apply ran none',
        () => {
          expect(journey.hooksAfterApply).toBe(1);
        },
      );
      then('the apply matches its snapshot', () => {
        expect(
          asSnap({ text: journey.apply.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when(
      '[t6] a dependency is added, and the bare apply runs on the old lock',
      () => {
        then(
          'pnpm refuses the stale lock, and the verb names the refresh',
          () => {
            expect(journey.stale.code).toBe(2);
            expect(journey.stale.stdout).toContain(
              'ERR_PNPM_OUTDATED_LOCKFILE',
            );
            expect(journey.stale.stderr).toContain(
              'rhx git.package.install --mode apply --lock refresh',
            );
          },
        );
        then('the refusal matches its snapshot', () => {
          expect(
            asSnap({ text: journey.stale.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
        then('the refusal reaches stderr whole, as on stdout', () => {
          expect(journey.stale.stderr).toEqual(journey.stale.stdout);
        });
      },
    );

    when('[t7] the refresh the refusal named runs, as printed', () => {
      then(
        'it converges: the lock is refreshed and the added dependency is linked',
        () => {
          expect(journey.recover.code).toBe(0);
          expect(journey.recoverLinked).toBe(true);
          expect(journey.recoverLock).toContain('tide-pool');
        },
      );
      then('the recovery matches its snapshot', () => {
        expect(
          asSnap({ text: journey.recover.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });
  });

  // .note = vision case=3 (the move refused with no consent) and case=4 (the move under consent)

  given(
    '[case2] a live tree on the pnpm default store moves to its own, on real pnpm',
    () => {
      // the tree's HOME is its own, so pnpm's default store lands inside the tree, never the human's
      const journey = useBeforeAll(async () => {
        const tree = genJourneyTree({ slug: 'gpi-acceptance-store-move' });
        const birth = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh'],
        });
        const storeAfterBirth = readStoreDir({ root: tree.root });
        const planned = runVerb({ tree, args: ['--store', 'tree'] });
        const refused = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree'],
        });
        const storeAfterRefusal = readStoreDir({ root: tree.root });
        const moved = runVerb({
          tree,
          args: ['--mode', 'apply', '--store', 'tree', '--purge', 'allow'],
        });
        const storeAfterMove = readStoreDir({ root: tree.root });
        return {
          tree,
          birth,
          storeAfterBirth,
          planned,
          refused,
          storeAfterRefusal,
          moved,
          storeAfterMove,
        };
      });

      when('[t0] the kept birth runs on a fresh tree', () => {
        then('it links the pnpm default store, under the tree HOME', () => {
          expect(journey.birth.code).toBe(0);
          expect(journey.storeAfterBirth).toContain(journey.tree.home);
        });
        then('the birth matches its snapshot', () => {
          expect(
            asSnap({ text: journey.birth.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });

      when('[t0.1] the plan for --store tree runs', () => {
        then('[i1] it predicts the purge and says consent is owed', () => {
          // the positive twin of the live plan's `not.toContain('needs consent')` in [case1] t3
          expect(journey.planned.code).toBe(0);
          expect(journey.planned.stdout).toContain('purge: needs consent');
        });
        then('the plan matches its snapshot', () => {
          expect(
            asSnap({ text: journey.planned.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });

      when('[t1] --store tree runs with no consent (vision case=3)', () => {
        then(
          '[i1] it refuses before pnpm runs, and names --purge allow',
          () => {
            expect(journey.refused.code).toBe(2);
            expect(journey.refused.stderr).toContain('--purge allow');
            expect(journey.storeAfterRefusal).toEqual(journey.storeAfterBirth);
          },
        );
        then('the refusal matches its snapshot', () => {
          expect(
            asSnap({ text: journey.refused.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });

      when(
        '[t2] --store tree --purge allow runs, with no tty (vision case=4)',
        () => {
          then(
            '[i4] the purge runs headless and the tree links its own store',
            () => {
              expect(journey.moved.code).toBe(0);
              // the positive twin of the bare apply's `not.toContain('purge: allowed')` in [case1] t5
              expect(journey.moved.stdout).toContain('purge: allowed');
              expect(journey.storeAfterMove).toContain(
                `${journey.tree.root}/.temp/pnpm.store`,
              );
            },
          );
          then('the move matches its snapshot', () => {
            expect(
              asSnap({ text: journey.moved.stdout, root: journey.tree.root }),
            ).toMatchSnapshot();
          });
        },
      );
    },
  );

  given(
    '[case3] a live tree whose node-linker moves, on real pnpm (vision case=21)',
    () => {
      const journey = useBeforeAll(async () => {
        const tree = genJourneyTree({ slug: 'gpi-acceptance-linker-move' });
        const birth = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--store', 'tree'],
        });
        fs.writeFileSync(
          path.join(tree.root, '.npmrc'),
          'node-linker=hoisted\n',
        );
        const refused = runVerb({ tree, args: ['--mode', 'apply'] });
        const linkerAfterRefusal = readModulesLine({
          root: tree.root,
          key: 'nodeLinker',
        });
        const moved = runVerb({
          tree,
          args: ['--mode', 'apply', '--purge', 'allow'],
        });
        const linkerAfterMove = readModulesLine({
          root: tree.root,
          key: 'nodeLinker',
        });
        return {
          tree,
          birth,
          refused,
          linkerAfterRefusal,
          moved,
          linkerAfterMove,
        };
      });

      when('[t0] the bare apply runs with no consent', () => {
        then(
          '[i1] it refuses before pnpm runs, and names --purge allow',
          () => {
            expect(journey.birth.code).toBe(0);
            expect(journey.refused.code).toBe(2);
            expect(journey.refused.stdout).toContain('node-linker');
            expect(journey.refused.stderr).toContain('--purge allow');
            expect(journey.linkerAfterRefusal).toContain('isolated');
          },
        );
        then('the refusal matches its snapshot', () => {
          expect(
            asSnap({ text: journey.refused.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });

      when('[t1] the apply runs with --purge allow', () => {
        then('[i4] the relink runs headless onto the hoisted layout', () => {
          expect(journey.moved.code).toBe(0);
          expect(journey.linkerAfterMove).toContain('hoisted');
          expect(journey.moved.stdout).toContain('purge: allowed');
        });
        then('the relink matches its snapshot', () => {
          expect(
            asSnap({ text: journey.moved.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case4] two trees on one machine: a live peer, a fresh tree beside it (vision case=9)',
    () => {
      // both trees share one HOME, so pnpm's default store is the machine's shared one
      const journey = useBeforeAll(async () => {
        const peer = genJourneyTree({ slug: 'gpi-acceptance-peer' });
        const fresh = {
          root: genJourneyTree({ slug: 'gpi-acceptance-fresh' }).root,
          home: peer.home,
        };
        const peerBirth = runVerb({
          tree: peer,
          args: ['--mode', 'apply', '--lock', 'refresh'],
        });
        const peerBefore = {
          modules: readModulesFile({ root: peer.root }),
          shared: listFiles({
            dir: path.join(peer.home, '.local', 'share', 'pnpm'),
          }),
        };
        const rehearse = runVerb({
          tree: fresh,
          args: ['--mode', 'rehearse', '--lock', 'refresh'],
        });
        const birth = runVerb({
          tree: fresh,
          args: [
            '--mode',
            'apply',
            '--lock',
            'refresh',
            '--store',
            'tree',
            '--birth',
          ],
        });
        const later = runVerb({ tree: fresh, args: ['--mode', 'apply'] });
        const peerAfter = {
          modules: readModulesFile({ root: peer.root }),
          shared: listFiles({
            dir: path.join(peer.home, '.local', 'share', 'pnpm'),
          }),
        };
        const freshStore = readStoreDir({ root: fresh.root });
        return {
          peer,
          fresh,
          peerBirth,
          peerBefore,
          rehearse,
          birth,
          later,
          peerAfter,
          freshStore,
        };
      });

      when(
        '[t0] the fresh tree rehearses, is born on its own store, then applies bare',
        () => {
          then(
            'each run succeeds, and the fresh tree links its own store',
            () => {
              expect(journey.peerBirth.code).toBe(0);
              expect(journey.rehearse.code).toBe(0);
              expect(journey.birth.code).toBe(0);
              expect(journey.later.code).toBe(0);
              expect(journey.freshStore).toContain(
                `${journey.fresh.root}/.temp/pnpm.store`,
              );
              expect(journey.later.stdout).not.toContain('purge');
            },
          );
          then('the peer tree and the shared store never see a write', () => {
            expect(journey.peerAfter.modules).toEqual(
              journey.peerBefore.modules,
            );
            expect(journey.peerAfter.shared).toEqual(journey.peerBefore.shared);
            expect(journey.peerBefore.shared.length).toBeGreaterThan(0);
          });
          then(
            'the rehearse, the birth, and the later apply match their snapshots',
            () => {
              expect(
                asSnap({
                  text: journey.rehearse.stdout,
                  root: journey.fresh.root,
                }),
              ).toMatchSnapshot();
              expect(
                asSnap({
                  text: journey.birth.stdout,
                  root: journey.fresh.root,
                }),
              ).toMatchSnapshot();
              expect(
                asSnap({
                  text: journey.later.stdout,
                  root: journey.fresh.root,
                }),
              ).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  given(
    '[case5] a live tree whose file sits at the filesystem link limit (vision case=32)',
    () => {
      // ext4 caps a file at 65000 links, which no hermetic tree reaches; the cp wrapper returns
      // the exact EMLINK fault a capped filesystem returns, for one file, and runs the real cp else
      const journey = useBeforeAll(async () => {
        const tree = genJourneyTree({ slug: 'gpi-acceptance-link-limit' });
        const birth = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--store', 'tree'],
        });
        const bin = genLinkLimitCp({ root: tree.root });
        const cpLog = path.join(bin, 'cp.log');
        const rehearse = runVerb({
          tree,
          args: ['--mode', 'rehearse'],
          env: {
            PATH: `${bin}:${process.env.PATH ?? ''}`,
            STUB_CP_LIMIT: 'wave-board/index.js',
            STUB_CP_LOG: cpLog,
          },
        });
        const cpCalls = fs.existsSync(cpLog)
          ? fs.readFileSync(cpLog, 'utf-8')
          : '';
        return { tree, birth, rehearse, cpCalls };
      });

      when('[t0] the rehearse runs and cp cannot hardlink one file', () => {
        then('the wrapper met the link limit on the vendored file', () => {
          // without this, a wrapper that never fired would let the rest pass vacuously
          expect(journey.cpCalls).toMatch(
            /limit: .*\/vendor\/wave-board\/index\.js/,
          );
        });
        then(
          'the file gets a real copy, and the rehearse proves the real tree untouched',
          () => {
            expect(journey.birth.code).toBe(0);
            expect(journey.rehearse.code).toBe(0);
            expect(journey.rehearse.stdout).toContain('real tree: untouched ✔');
          },
        );
        then('the vendored file in the real tree keeps its content', () => {
          expect(
            fs.readFileSync(
              path.join(journey.tree.root, 'vendor', 'wave-board', 'index.js'),
              'utf-8',
            ),
          ).toEqual("module.exports = 'tube';\n");
        });
        then('the rehearse matches its snapshot', () => {
          expect(
            asSnap({ text: journey.rehearse.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
      });
    },
  );

  // .note = vision case=11 (a pnpm fault mid-apply): the 💥 render against real pnpm
  given(
    '[case6] a fresh tree whose declared local package is absent, on real pnpm',
    () => {
      // a fault the caller did not cause in the verb: real pnpm exits 1 on a file: dep with no dir,
      // with no network, so the built verb's 💥 render is proven against pnpm itself
      const journey = useBeforeAll(async () => {
        const tree = genJourneyTree({ slug: 'gpi-acceptance-pnpm-fault' });
        setDependencies({
          root: tree.root,
          names: ['wave-board', 'ghost-board'],
        });
        const apply = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--birth'],
        });
        // read before the re-run writes the tree
        const ghostLinkedAfterFault = fs.existsSync(
          path.join(tree.root, 'node_modules', 'ghost-board'),
        );
        // the caller clears the cause pnpm named, then runs the command the fault printed
        const dir = path.join(tree.root, 'vendor', 'ghost-board');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(
          path.join(dir, 'package.json'),
          JSON.stringify({ name: 'ghost-board', version: '1.0.0' }, null, 2),
        );
        fs.writeFileSync(
          path.join(dir, 'index.js'),
          "module.exports = 'tube';\n",
        );
        const rerun = runVerb({
          tree,
          args: ['--mode', 'apply', '--lock', 'refresh', '--birth'],
        });
        return { tree, apply, ghostLinkedAfterFault, rerun };
      });

      when('[t0] the apply runs and pnpm faults', () => {
        then(
          'it exits 1 with the qualified malfunction header, on both streams',
          () => {
            expect(journey.apply.code).toBe(1);
            expect(journey.apply.stdout).toContain('💥 MalfunctionError:');
            expect(journey.apply.stderr).toContain('💥 MalfunctionError:');
          },
        );
        then('the fault names the pnpm line and the log to read', () => {
          expect(journey.apply.stdout).toContain('pnpm: ');
          expect(journey.apply.stdout).toContain('log: ');
        });
        then('the absent package is never linked', () => {
          expect(journey.ghostLinkedAfterFault).toBe(false);
        });
        then('the fault matches its snapshot', () => {
          expect(
            asSnap({ text: journey.apply.stdout, root: journey.tree.root }),
          ).toMatchSnapshot();
        });
        then('the fault reaches stderr whole, as on stdout', () => {
          expect(journey.apply.stderr).toEqual(journey.apply.stdout);
        });
      });

      when(
        '[t1] the cause is cleared, and the command the fault printed runs again',
        () => {
          then(
            'it converges: the birth lands and the package is linked',
            () => {
              expect(journey.rerun.code).toBe(0);
              expect(
                fs.existsSync(
                  path.join(journey.tree.root, 'node_modules', 'ghost-board'),
                ),
              ).toBe(true);
            },
          );
          then('the re-run matches its snapshot', () => {
            expect(
              asSnap({ text: journey.rerun.stdout, root: journey.tree.root }),
            ).toMatchSnapshot();
          });
        },
      );
    },
  );
});

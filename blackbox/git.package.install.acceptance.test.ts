import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

import { ConstraintError } from 'helpful-errors';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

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
const genJourneyTree = (input: { slug: string }): { root: string; home: string } => {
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
    .replace(/\b\d+(\.\d+)?m?s\b/g, '<time>');

// one top-level line a real pnpm wrote into the tree's .modules.yaml
const readModulesLine = (input: { root: string; key: string }): string =>
  fs
    .readFileSync(path.join(input.root, 'node_modules', '.modules.yaml'), 'utf-8')
    .split('\n')
    .find((line) => line.startsWith(`${input.key}:`)) ?? '';

// the storeDir a real pnpm wrote into the tree's .modules.yaml
const readStoreDir = (input: { root: string }): string =>
  readModulesLine({ root: input.root, key: 'storeDir' });

describe('git.package.install (acceptance)', () => {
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
      const planRefresh = runVerb({ tree, args: ['--mode', 'plan', '--lock', 'refresh'] });
      // the plans' footprint, read before any later step writes the tree
      const afterPlans = {
        modules: fs.existsSync(path.join(tree.root, 'node_modules')),
        lock: fs.existsSync(path.join(tree.root, 'pnpm-lock.yaml')),
      };
      const birth = runVerb({
        tree,
        args: ['--mode', 'apply', '--lock', 'refresh', '--store', 'tree', '--birth'],
      });
      const storeAfterBirth = readStoreDir({ root: tree.root });
      const planLive = runVerb({ tree, args: [] });
      const rehearse = runVerb({ tree, args: ['--mode', 'rehearse'] });
      const apply = runVerb({ tree, args: ['--mode', 'apply'] });
      setDependencies({ root: tree.root, names: ['wave-board', 'tide-pool'] });
      const stale = runVerb({ tree, args: ['--mode', 'apply'] });
      return { tree, help, planFresh, planRefresh, afterPlans, birth, storeAfterBirth, planLive, rehearse, apply, stale };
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
        expect(journey.afterPlans.modules).toBe(false);
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ text: journey.planFresh.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t1.1] the named refresh plan runs', () => {
      then('it plans, runs naught, and offers the birth on the tree store', () => {
        expect(journey.planRefresh.code).toBe(0);
        expect(journey.planRefresh.stdout).toContain('mode: plan');
        expect(journey.planRefresh.stdout).toContain('--store tree --birth');
        expect(journey.afterPlans.lock).toBe(false);
        expect(journey.afterPlans.modules).toBe(false);
      });
      then('the plan matches its snapshot', () => {
        expect(
          asSnap({ text: journey.planRefresh.stdout, root: journey.tree.root }),
        ).toMatchSnapshot();
      });
    });

    when('[t2] the birth runs: a fresh lock, the tree store, hooks on', () => {
      then('it writes the lock and links the tree store', () => {
        expect(journey.birth.code).toBe(0);
        expect(fs.existsSync(path.join(journey.tree.root, 'pnpm-lock.yaml'))).toBe(true);
        expect(journey.storeAfterBirth).toContain(`${journey.tree.root}/.temp/pnpm.store`);
        expect(journey.birth.stdout).toContain('scripts: on (birth)');
      });
      then('the birth matches its snapshot', () => {
        expect(asSnap({ text: journey.birth.stdout, root: journey.tree.root })).toMatchSnapshot();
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
        expect(asSnap({ text: journey.planLive.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t4] the rehearse runs', () => {
      then('[i3] it proves the real tree untouched', () => {
        expect(journey.rehearse.code).toBe(0);
        expect(journey.rehearse.stdout).toContain('real tree: untouched ✔');
      });
      then('the rehearse matches its snapshot', () => {
        expect(asSnap({ text: journey.rehearse.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t5] the bare apply runs', () => {
      then('[i4] it converges headless, with no purge', () => {
        expect(journey.apply.code).toBe(0);
        expect(journey.apply.stdout).not.toContain('purge: allowed');
      });
      then('the apply matches its snapshot', () => {
        expect(asSnap({ text: journey.apply.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t6] a dependency is added, and the bare apply runs on the old lock', () => {
      then('pnpm refuses the stale lock, and the verb names the refresh', () => {
        expect(journey.stale.code).toBe(2);
        expect(journey.stale.stdout).toContain('ERR_PNPM_OUTDATED_LOCKFILE');
        expect(journey.stale.stderr).toContain(
          'rhx git.package.install --mode apply --lock refresh',
        );
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ text: journey.stale.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });
  });

  given('[case2] a live tree on the pnpm default store moves to its own, on real pnpm', () => {
    // the tree's HOME is its own, so pnpm's default store lands inside the tree, never the human's
    const journey = useBeforeAll(async () => {
      const tree = genJourneyTree({ slug: 'gpi-acceptance-store-move' });
      const birth = runVerb({ tree, args: ['--mode', 'apply', '--lock', 'refresh'] });
      const storeAfterBirth = readStoreDir({ root: tree.root });
      const planned = runVerb({ tree, args: ['--store', 'tree'] });
      const refused = runVerb({ tree, args: ['--mode', 'apply', '--store', 'tree'] });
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
    });

    when('[t0.1] the plan for --store tree runs', () => {
      then('[i1] it predicts the purge and says consent is owed', () => {
        // the positive twin of the live plan's `not.toContain('needs consent')` in [case1] t3
        expect(journey.planned.code).toBe(0);
        expect(journey.planned.stdout).toContain('purge: needs consent');
      });
    });

    when('[t1] --store tree runs with no consent (vision case=3)', () => {
      then('[i1] it refuses before pnpm runs, and names --purge allow', () => {
        expect(journey.refused.code).toBe(2);
        expect(journey.refused.stderr).toContain('--purge allow');
        expect(journey.storeAfterRefusal).toEqual(journey.storeAfterBirth);
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ text: journey.refused.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t2] --store tree --purge allow runs, with no tty (vision case=4)', () => {
      then('[i4] the purge runs headless and the tree links its own store', () => {
        expect(journey.moved.code).toBe(0);
        // the positive twin of the bare apply's `not.toContain('purge: allowed')` in [case1] t5
        expect(journey.moved.stdout).toContain('purge: allowed');
        expect(journey.storeAfterMove).toContain(`${journey.tree.root}/.temp/pnpm.store`);
      });
      then('the move matches its snapshot', () => {
        expect(asSnap({ text: journey.moved.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });
  });

  given('[case3] a live tree whose node-linker moves, on real pnpm (vision case=21)', () => {
    const journey = useBeforeAll(async () => {
      const tree = genJourneyTree({ slug: 'gpi-acceptance-linker-move' });
      const birth = runVerb({
        tree,
        args: ['--mode', 'apply', '--lock', 'refresh', '--store', 'tree'],
      });
      fs.writeFileSync(path.join(tree.root, '.npmrc'), 'node-linker=hoisted\n');
      const refused = runVerb({ tree, args: ['--mode', 'apply'] });
      const linkerAfterRefusal = readModulesLine({ root: tree.root, key: 'nodeLinker' });
      const moved = runVerb({ tree, args: ['--mode', 'apply', '--purge', 'allow'] });
      const linkerAfterMove = readModulesLine({ root: tree.root, key: 'nodeLinker' });
      return { tree, birth, refused, linkerAfterRefusal, moved, linkerAfterMove };
    });

    when('[t0] the bare apply runs with no consent', () => {
      then('[i1] it refuses before pnpm runs, and names --purge allow', () => {
        expect(journey.birth.code).toBe(0);
        expect(journey.refused.code).toBe(2);
        expect(journey.refused.stdout).toContain('node-linker');
        expect(journey.refused.stderr).toContain('--purge allow');
        expect(journey.linkerAfterRefusal).toContain('isolated');
      });
      then('the refusal matches its snapshot', () => {
        expect(asSnap({ text: journey.refused.stdout, root: journey.tree.root })).toMatchSnapshot();
      });
    });

    when('[t1] the apply runs with --purge allow', () => {
      then('[i4] the relink runs headless onto the hoisted layout', () => {
        expect(journey.moved.code).toBe(0);
        expect(journey.linkerAfterMove).toContain('hoisted');
      });
    });
  });
});

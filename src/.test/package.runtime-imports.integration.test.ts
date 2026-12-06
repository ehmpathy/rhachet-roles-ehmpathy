import * as fs from 'fs';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { asRuntimeImportsUndeclaredMessage } from './asRuntimeImportsUndeclaredMessage';
import { getAllRuntimeImportsUndeclared } from './getAllRuntimeImportsUndeclared';

/**
 * .what = shipped files that a consumer never runs, so their imports may be dev-only
 * .why = each entry must say why no consumer path loads the file; a reviewer can dispute it
 */
const DEV_ONLY_IMPORTERS: { path: string; why: string }[] = [
  ...[
    'src/domain.roles/librarian/skills/brief.compress/runPerfevals.evals.ts',
    'src/domain.roles/librarian/skills/brief.condense/runPerfevals.evals.ts',
    'src/domain.roles/librarian/skills/brief.condense/runPerfevals.telegraphic.evals.ts',
    'src/domain.roles/librarian/skills/cluster/cluster.perfeval.ts',
    'src/domain.roles/librarian/skills/kernelize/kernelize.perfeval.ts',
  ].map((evalPath) => ({
    path: evalPath,
    why: 'a perfeval: a maintainer runs it in this repo to grade a brain; no skill a consumer calls loads it',
  })),
  {
    path: 'src/contract/commands/codegenBriefOptions.ts',
    why: 'a codegen a maintainer runs in this repo via `npx tsx`; its output is committed, the command is not run by consumers',
  },
  {
    path: 'src/domain.roles/mechanic/inits/claude.hooks/genHookTempCwd.ts',
    why: 'a test fixture for the claude hooks; only *.integration.test.ts files and genPermissionLayersFixture (itself a fixture) call it',
  },
];

/**
 * .what = packages the host supplies at runtime, so this package need not declare them
 * .why = every consumer runs this package inside rhachet; rhachet loads the role, so a
 *        second, declared copy could only diverge from the host that loads it
 */
const HOST_PACKAGES: { name: string; why: string }[] = [
  {
    name: 'rhachet',
    why: 'the host: every consumer installs rhachet to link and run this role',
  },
];

/**
 * .what = the path a maintainer edits to add a dev-only importer
 * .why = the clamp's message names it, so a red points at the one file that owns the list
 */
const CLAMP_PATH = 'src/.test/package.runtime-imports.integration.test.ts';

/**
 * .what = write a minimal package tree into a temp dir, for the fixture cases
 * .why = each case needs one tiny package whose manifest and files it controls, so a
 *        case reads its own input in full and no other case can change it
 */
const genFixturePackage = (input: {
  slug: string;
  manifest: Record<string, Record<string, string>>;
  files: Record<string, string>;
}): { rootDir: string } => {
  const rootDir = genTempDir({ slug: input.slug });
  fs.writeFileSync(
    path.join(rootDir, 'package.json'),
    JSON.stringify({ name: 'fixture', ...input.manifest }, null, 2),
  );
  fs.writeFileSync(
    path.join(rootDir, 'tsconfig.build.json'),
    JSON.stringify({
      compilerOptions: { rootDir: 'src' },
      include: ['src/**/*.ts'],
      exclude: ['**/*.test.ts', '**/.test/**/*'],
    }),
  );
  Object.entries(input.files).forEach(([relPath, content]) => {
    fs.mkdirSync(path.dirname(path.join(rootDir, relPath)), { recursive: true });
    fs.writeFileSync(path.join(rootDir, relPath), content);
  });
  return { rootDir };
};

/**
 * .what = run the clamp on a fixture, wrapped so useBeforeAll can share it
 * .why = useBeforeAll hands back a proxy, which a bare array does not survive, so the
 *        result rides in an object
 */
const getAllUndeclaredOfFixture = (input: {
  rootDir: string;
  devOnlyImporters: { path: string; why: string }[];
}) => ({
  undeclared: getAllRuntimeImportsUndeclared({
    rootDir: input.rootDir,
    devOnlyImporters: input.devOnlyImporters,
    hostPackages: HOST_PACKAGES,
  }),
});

describe('package.runtime-imports', () => {
  given('[case4] this package: its shipped src and its package.json', () => {
    when('[t0] every value import in a shipped, non-dev-only file is read', () => {
      then('each one is in dependencies, or is a host package', () => {
        const undeclared = getAllRuntimeImportsUndeclared({
          rootDir: path.join(__dirname, '../..'),
          devOnlyImporters: DEV_ONLY_IMPORTERS,
          hostPackages: HOST_PACKAGES,
        });

        // fail with the readable tree, so the red names each fix
        if (undeclared.length > 0)
          throw new ConstraintError(
            asRuntimeImportsUndeclaredMessage({
              undeclared,
              clampPath: CLAMP_PATH,
            }),
          );
        expect(undeclared).toEqual([]);
      });

      then('each dev-only importer names a file that exists', () => {
        // a renamed file would leave a stale entry that excuses no file and misleads a reader
        const rootDir = path.join(__dirname, '../..');
        const absent = DEV_ONLY_IMPORTERS.filter(
          (entry) => !fs.existsSync(path.join(rootDir, entry.path)),
        ).map((entry) => entry.path);
        expect(absent).toEqual([]);
      });
    });
  });

  given('[case4b] a fixture whose runtime file imports a devDependency', () => {
    const fixture = useBeforeAll(async () =>
      genFixturePackage({
        slug: 'runtime-imports-case4b',
        manifest: {
          dependencies: { 'iso-time': '1.0.0' },
          devDependencies: { 'rhachet-brains-foo': '0.2.1' },
        },
        files: {
          'src/guard/getAllGuardBrainAtoms.ts': [
            "import { genBrainAtom } from 'rhachet-brains-foo';",
            "import { asIsoTimeStamp } from 'iso-time';",
            "import * as fs from 'fs';",
            "import { helper } from './helper';",
            'export const atoms = [genBrainAtom(), asIsoTimeStamp, fs, helper];',
          ].join('\n'),
          'src/guard/helper.ts': 'export const helper = 1;',
        },
      }),
    );

    when('[t0] the clamp runs on it', () => {
      const result = useBeforeAll(async () =>
        getAllUndeclaredOfFixture({ rootDir: fixture.rootDir, devOnlyImporters: [] }),
      );

      then('it names the devDependency and its importer, and no other', () => {
        expect(result.undeclared).toEqual([
          {
            package: 'rhachet-brains-foo',
            declaredIn: { section: 'devDependencies', version: '0.2.1' },
            importers: ['src/guard/getAllGuardBrainAtoms.ts'],
          },
        ]);
      });

      then('its message names the package, the importer, and both exits', () => {
        const message = asRuntimeImportsUndeclaredMessage({
          undeclared: result.undeclared,
          clampPath: CLAMP_PATH,
        });
        expect(message).toContain('1 runtime import is not a dependency');
        expect(message).toContain('declared in: devDependencies @ 0.2.1');
        expect(message).toContain(
          'rhx set.package.upgrade --package rhachet-brains-foo --to 0.2.1',
        );
        expect(message).toContain('add the importer to DEV_ONLY_IMPORTERS');
        expect(message).toMatchSnapshot();
      });
    });
  });

  given('[case4c] a fixture whose dev-only file imports a devDependency', () => {
    const fixture = useBeforeAll(async () =>
      genFixturePackage({
        slug: 'runtime-imports-case4c',
        manifest: { devDependencies: { bottleneck: '2.19.5' } },
        files: {
          'src/kernelize/kernelize.perfeval2.ts':
            "import Bottleneck from 'bottleneck';\nexport const limiter = new Bottleneck();",
        },
      }),
    );

    when('[t0] the file is absent from the dev-only list', () => {
      const result = useBeforeAll(async () =>
        getAllUndeclaredOfFixture({ rootDir: fixture.rootDir, devOnlyImporters: [] }),
      );

      then('it fails, and the message names both exits', () => {
        expect(result.undeclared.length).toEqual(1);
        const message = asRuntimeImportsUndeclaredMessage({
          undeclared: result.undeclared,
          clampPath: CLAMP_PATH,
        });
        expect(message).toContain('a consumer runs an importer');
        expect(message).toContain('no consumer runs an importer');
        expect(message).toMatchSnapshot();
      });
    });

    when('[t1] the file is on the dev-only list with a why', () => {
      const result = useBeforeAll(async () =>
        getAllUndeclaredOfFixture({
          rootDir: fixture.rootDir,
          devOnlyImporters: [
            {
              path: 'src/kernelize/kernelize.perfeval2.ts',
              why: 'a perfeval runs only in this repo, never in a consumer',
            },
          ],
        }),
      );

      then('it passes', () => {
        expect(result.undeclared).toEqual([]);
      });
    });
  });

  given('[case4d] a fixture with each import form', () => {
    const fixture = useBeforeAll(async () =>
      genFixturePackage({
        slug: 'runtime-imports-case4d',
        manifest: {},
        files: {
          'src/forms.ts': [
            "import type { A } from 'pkg-type-only';",
            "import { type B } from 'pkg-named-type-only';",
            "export type { C } from 'pkg-reexport-type-only';",
            "export { type C2, type C3 } from 'pkg-reexport-named-type-only';",
            "import { c4 } from '#internal/util';",
            "export { d } from 'pkg-reexport';",
            "const e = require('pkg-require');",
            "const f = async () => import('pkg-dynamic');",
            "import g = require('pkg-import-equals');",
            "import { h } from '@scope/pkg-scoped/deep/path';",
            "import { i } from 'node:path';",
            "import { j } from 'fs/promises';",
            "import { k } from 'rhachet/keyrack';",
            'export const all = [e, f, g, h, i, j, k];',
          ].join('\n'),
          'src/ambient.d.ts': "import { n } from 'pkg-in-a-declaration';",
          'src/forms.test.ts': "import { l } from 'pkg-in-a-test';",
          'src/.test/fixture.ts': "import { m } from 'pkg-in-a-test-dir';",
        },
      }),
    );

    when('[t0] the clamp runs on it', () => {
      const result = useBeforeAll(async () =>
        getAllUndeclaredOfFixture({ rootDir: fixture.rootDir, devOnlyImporters: [] }),
      );

      then('it reads every value form, and skips type forms, builtins, the host, declaration files, and test files', () => {
        expect(result.undeclared.map((entry) => entry.package)).toEqual([
          '@scope/pkg-scoped',
          'pkg-dynamic',
          'pkg-import-equals',
          'pkg-reexport',
          'pkg-require',
        ]);
      });

      then('a package declared nowhere names the install and where to find a version', () => {
        const scoped = result.undeclared.filter(
          (entry) => entry.package === '@scope/pkg-scoped',
        );
        expect(scoped.map((entry) => entry.declaredIn)).toEqual([null]);
        const message = asRuntimeImportsUndeclaredMessage({
          undeclared: scoped,
          clampPath: CLAMP_PATH,
        });
        expect(message).toContain('declared in: none');
        expect(message).toContain(
          'rhx set.package.install --package @scope/pkg-scoped --at <version> --for prod',
        );
        expect(message).toContain(
          '<version>: the exact version the package page of the registry lists as latest',
        );
        expect(message).not.toContain('npm view');
        expect(message).toMatchSnapshot();
      });
    });
  });

  given('[case4f] a fixture whose build config matches no source file', () => {
    const fixture = useBeforeAll(async () =>
      genFixturePackage({
        slug: 'runtime-imports-case4f',
        manifest: {},
        files: {},
      }),
    );

    when('[t0] the clamp runs on it', () => {
      then('it halts as a malfunction, never as a pass', () => {
        const error = getError(() =>
          getAllUndeclaredOfFixture({
            rootDir: fixture.rootDir,
            devOnlyImporters: [],
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error?.message).toContain('matched no source file');
        expect(error?.message.split('\n')[0]).toEqual(
          '💥 MalfunctionError: tsconfig.build.json matched no source file',
        );

        // the temp dir is masked, so the full render is snapped live
        expect(
          (error?.message ?? '').split(fixture.rootDir).join('<fixture>'),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case4e] a fixture with two undeclared packages', () => {
    const fixture = useBeforeAll(async () =>
      genFixturePackage({
        slug: 'runtime-imports-case4e',
        manifest: {
          devDependencies: {
            'rhachet-brains-openrouter': '0.1.3',
            'rhachet-brains-xai': '0.3.3',
          },
        },
        files: {
          'src/brain/getAllBrainAtoms.ts':
            "import { a } from 'rhachet-brains-openrouter';\nimport { b } from 'rhachet-brains-xai';\nexport const all = [a, b];",
          'src/guardBorder/getAllGuardBorderBrainAtoms.ts':
            "import { a } from 'rhachet-brains-openrouter';\nimport { b } from 'rhachet-brains-xai';\nexport const all = [a, b];",
        },
      }),
    );

    when('[t0] the clamp runs on it', () => {
      const result = useBeforeAll(async () =>
        getAllUndeclaredOfFixture({ rootDir: fixture.rootDir, devOnlyImporters: [] }),
      );

      then('the message renders both packages as one tree', () => {
        const message = asRuntimeImportsUndeclaredMessage({
          undeclared: result.undeclared,
          clampPath: CLAMP_PATH,
        });
        expect(message).toContain('2 runtime imports are not dependencies');
        expect(message).toMatchSnapshot();
      });
    });
  });
});

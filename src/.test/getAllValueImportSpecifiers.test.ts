import { given, then, when } from 'test-fns';

import { getAllValueImportSpecifiers } from './getAllValueImportSpecifiers';

const TEST_CASES: {
  description: string;
  source: string;
  expected: string[];
}[] = [
  {
    description: 'a static import',
    source: "import { a } from 'pkg-a';",
    expected: ['pkg-a'],
  },
  {
    description: 'a side-effect import',
    source: "import 'pkg-side-effect';",
    expected: ['pkg-side-effect'],
  },
  {
    description: 'a default import with a type-only name',
    source: "import A, { type B } from 'pkg-default';",
    expected: ['pkg-default'],
  },
  {
    description: 'an empty name list',
    source: "import {} from 'pkg-empty';",
    expected: ['pkg-empty'],
  },
  {
    description: 'a re-export',
    source: "export { a } from 'pkg-reexport';",
    expected: ['pkg-reexport'],
  },
  {
    description: 'an export-all',
    source: "export * from 'pkg-export-all';",
    expected: ['pkg-export-all'],
  },
  {
    description: 'an import-equals',
    source: "import a = require('pkg-import-equals');",
    expected: ['pkg-import-equals'],
  },
  {
    description: 'a require call deep in a function',
    source: "const f = () => { const a = require('pkg-require'); return a; };",
    expected: ['pkg-require'],
  },
  {
    description: 'a dynamic import',
    source: "const f = async () => import('pkg-dynamic');",
    expected: ['pkg-dynamic'],
  },
  {
    description: 'a type-only import',
    source: "import type { A } from 'pkg-type';",
    expected: [],
  },
  {
    description: 'an import of only type-only names',
    source: "import { type A, type B } from 'pkg-names-type';",
    expected: [],
  },
  {
    description: 'a type-only re-export',
    source: "export type { A } from 'pkg-reexport-type';",
    expected: [],
  },
  {
    description: 're-export of only type-only names',
    source: "export { type A, type B } from 'pkg-reexport-names-type';",
    expected: [],
  },
  {
    description: 're-export of a mix of type-only and value names',
    source: "export { type A, B } from 'pkg-reexport-mixed';",
    expected: ['pkg-reexport-mixed'],
  },
  {
    description: 'an export with no module',
    source: 'export const a = 1;',
    expected: [],
  },
  {
    description: 'a require of a computed name',
    source: 'const a = require(name);',
    expected: [],
  },
  {
    description: 'a dynamic import of a computed name',
    source: 'const a = () => import(name);',
    expected: [],
  },
];

describe('getAllValueImportSpecifiers', () => {
  given('[case1] the source of one typescript file', () => {
    TEST_CASES.forEach((thisCase, index) =>
      when(`[t${index}] it contains ${thisCase.description}`, () => {
        then(`it reads ${thisCase.expected.length} specifiers`, () => {
          expect(
            getAllValueImportSpecifiers({
              path: 'src/file.ts',
              source: thisCase.source,
            }),
          ).toEqual(thisCase.expected);
        });
      }),
    );
  });
});

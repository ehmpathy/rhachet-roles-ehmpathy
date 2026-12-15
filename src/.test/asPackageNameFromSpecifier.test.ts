import { given, then, when } from 'test-fns';

import { asPackageNameFromSpecifier } from './asPackageNameFromSpecifier';

const TEST_CASES: {
  description: string;
  specifier: string;
  expected: string | null;
}[] = [
  { description: 'a relative path', specifier: './helper', expected: null },
  { description: 'a parent path', specifier: '../helper', expected: null },
  { description: 'an absolute path', specifier: '/abs/helper', expected: null },
  {
    description: 'the @src alias',
    specifier: '@src/domain/lesson',
    expected: null,
  },
  { description: 'the @ alias', specifier: '@/lesson', expected: null },
  { description: 'a node: builtin', specifier: 'node:path', expected: null },
  { description: 'a # subpath import', specifier: '#internal/util', expected: null },
  { description: 'a bare builtin', specifier: 'fs', expected: null },
  { description: 'a builtin subpath', specifier: 'fs/promises', expected: null },
  { description: 'a bare package', specifier: 'zod', expected: 'zod' },
  { description: 'a package subpath', specifier: 'zod/v4', expected: 'zod' },
  {
    description: 'a scoped package',
    specifier: '@scope/pkg',
    expected: '@scope/pkg',
  },
  {
    description: 'a scoped package subpath',
    specifier: '@scope/pkg/deep/path',
    expected: '@scope/pkg',
  },
  { description: 'a scope with no package', specifier: '@scope', expected: null },
];

describe('asPackageNameFromSpecifier', () => {
  given('[case1] a module specifier', () => {
    TEST_CASES.forEach((thisCase, index) =>
      when(`[t${index}] it is ${thisCase.description}`, () => {
        then(`it names ${thisCase.expected ?? 'no package'}`, () => {
          expect(
            asPackageNameFromSpecifier({ specifier: thisCase.specifier }),
          ).toEqual(thisCase.expected);
        });
      }),
    );
  });
});

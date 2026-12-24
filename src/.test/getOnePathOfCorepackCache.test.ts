import { getOnePathOfCorepackCache } from './getOnePathOfCorepackCache';

const TEST_CASES: {
  description: string;
  given: { home: string };
  expect: { output: string };
}[] = [
  {
    description: 'the cache sits under .cache/node/corepack of the home',
    given: { home: '/home/turtle' },
    expect: { output: '/home/turtle/.cache/node/corepack' },
  },
  {
    description: 'a slash at the end of the home adds no empty segment',
    given: { home: '/home/turtle/' },
    expect: { output: '/home/turtle/.cache/node/corepack' },
  },
];

describe('getOnePathOfCorepackCache', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(getOnePathOfCorepackCache(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});

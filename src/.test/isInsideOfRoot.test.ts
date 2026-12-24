import { isInsideOfRoot } from './isInsideOfRoot';

const TEST_CASES = [
  {
    description: 'the root itself is inside',
    given: { real: '/tmp', root: '/tmp' },
    expect: { output: true },
  },
  {
    description: 'a path under the root is inside',
    given: { real: '/tmp/test-fns/reef/settings.json', root: '/tmp' },
    expect: { output: true },
  },
  {
    description: 'a peer dir that shares the root as a name prefix is outside',
    given: { real: '/tmp-peer/settings.json', root: '/tmp' },
    expect: { output: false },
  },
  {
    description: 'a parent of the root is outside',
    given: { real: '/home/seaturtle', root: '/home/seaturtle/git/reef' },
    expect: { output: false },
  },
  {
    description: 'a root that ends in a separator admits its children',
    given: { real: '/tmp/reef', root: '/tmp/' },
    expect: { output: true },
  },
];

describe('isInsideOfRoot', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(isInsideOfRoot(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});

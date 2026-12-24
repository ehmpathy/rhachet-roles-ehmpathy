import { asTreestructOfRoots } from './asTreestructOfRoots';

const TEST_CASES: {
  description: string;
  given: { roots: string[] };
  expect: { output: string[] };
}[] = [
  {
    description: 'no root renders no line',
    given: { roots: [] },
    expect: { output: [] },
  },
  {
    description: 'one root closes the list',
    given: { roots: ['/a'] },
    expect: { output: ['   │  └─ /a'] },
  },
  {
    description: 'the last of three roots closes the list, the rest branch',
    given: { roots: ['/a', '/b', '/c'] },
    expect: { output: ['   │  ├─ /a', '   │  ├─ /b', '   │  └─ /c'] },
  },
];

describe('asTreestructOfRoots', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asTreestructOfRoots(thisCase.given)).toEqual(
        thisCase.expect.output,
      );
    }),
  );
});

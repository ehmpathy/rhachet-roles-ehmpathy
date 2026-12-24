import { pathToFileURL } from 'node:url';

import { asPathOfFsArg } from './asPathOfFsArg';

const TEST_CASES: {
  description: string;
  given: { arg: unknown };
  expect: { output: string | null };
}[] = [
  {
    description: 'a string is its own path',
    given: { arg: '/tmp/reef/notes.txt' },
    expect: { output: '/tmp/reef/notes.txt' },
  },
  {
    description: 'a relative string is returned as typed',
    given: { arg: '../reef-notes.txt' },
    expect: { output: '../reef-notes.txt' },
  },
  {
    description: 'a Buffer reads as the path it carries',
    given: { arg: Buffer.from('/tmp/reef/notes.txt') },
    expect: { output: '/tmp/reef/notes.txt' },
  },
  {
    description: 'a file URL reads as the path it names',
    given: { arg: pathToFileURL('/tmp/reef/notes.txt') },
    expect: { output: '/tmp/reef/notes.txt' },
  },
  {
    description: 'a file descriptor names no path',
    given: { arg: 7 },
    expect: { output: null },
  },
  {
    description: 'an absent arg names no path',
    given: { arg: undefined },
    expect: { output: null },
  },
  {
    description: 'an object that is no URL names no path',
    given: { arg: { href: '/tmp/reef' } },
    expect: { output: null },
  },
];

describe('asPathOfFsArg', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asPathOfFsArg(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});

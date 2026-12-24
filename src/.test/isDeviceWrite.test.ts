import { isDeviceWrite } from './isDeviceWrite';

const TEST_CASES: {
  description: string;
  given: { real: string };
  expect: { output: boolean };
}[] = [
  { description: '/dev/null passes', given: { real: '/dev/null' }, expect: { output: true } },
  { description: '/dev/stdout passes', given: { real: '/dev/stdout' }, expect: { output: true } },
  { description: '/dev/stderr passes', given: { real: '/dev/stderr' }, expect: { output: true } },
  { description: '/dev/tty passes', given: { real: '/dev/tty' }, expect: { output: true } },
  { description: 'a descriptor passes', given: { real: '/dev/fd/3' }, expect: { output: true } },
  { description: '/dev/shm carries real files, so it is refused', given: { real: '/dev/shm/reef.txt' }, expect: { output: false } },
  { description: 'a path beside /dev is refused', given: { real: '/devices/null' }, expect: { output: false } },
  { description: 'a home path is refused', given: { real: '/home/turtle/.claude/settings.json' }, expect: { output: false } },
];

describe('isDeviceWrite', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(isDeviceWrite(thisCase.given)).toEqual(thisCase.expect.output);
    }),
  );
});

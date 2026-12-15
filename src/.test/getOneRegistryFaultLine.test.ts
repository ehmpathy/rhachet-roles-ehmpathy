import { given, then, when } from 'test-fns';

import { getOneRegistryFaultLine } from './getOneRegistryFaultLine';

const TEST_CASES: {
  description: string;
  output: string;
  expected: string | null;
}[] = [
  {
    description: 'a pnpm metadata fetch failure',
    output: 'progress\n ERR_PNPM_META_FETCH_FAIL GET https://registry.npmjs.org/zod\nend',
    expected: 'ERR_PNPM_META_FETCH_FAIL GET https://registry.npmjs.org/zod',
  },
  {
    description: 'a connect timeout',
    output: 'npm error code ETIMEDOUT',
    expected: 'npm error code ETIMEDOUT',
  },
  {
    description: 'a dns failure',
    output: 'getaddrinfo ENOTFOUND registry.npmjs.org',
    expected: 'getaddrinfo ENOTFOUND registry.npmjs.org',
  },
  {
    description: 'a refused connection, with a clean line before it',
    output: 'resolved 12 packages\nconnect ECONNREFUSED 127.0.0.1:4873',
    expected: 'connect ECONNREFUSED 127.0.0.1:4873',
  },
  {
    description: 'two fault lines, so only the first is named',
    output: 'a ECONNRESET\nb ETIMEDOUT',
    expected: 'a ECONNRESET',
  },
  {
    description: 'a manifest defect, which is not a registry fault',
    output: "Cannot find module 'rhachet-brains-openrouter'",
    expected: null,
  },
  { description: 'empty output', output: '', expected: null },
];

describe('getOneRegistryFaultLine', () => {
  TEST_CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] the fault line is read from the output', () => {
        then('it names the fault line, or null when none', () => {
          expect(getOneRegistryFaultLine({ output: thisCase.output })).toEqual(
            thisCase.expected,
          );
        });
      });
    }),
  );
});

import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asRegistryFaultError } from './asRegistryFaultError';

describe('asRegistryFaultError', () => {
  given('[case1] a metadata fetch fault from the registry', () => {
    when('[t0] the error is built', () => {
      const error = asRegistryFaultError({
        step: 'pnpm install, in a temp consumer of rhachet + reef-roles@1.0.0',
        faultLine: 'ERR_PNPM_META_FETCH_FAIL GET https://registry.npmjs.org/zod',
      });

      then(
        'it is a malfunction, so the exit is 1 and not the 2 of a manifest red',
        () => {
          expect(error).toBeInstanceOf(MalfunctionError);
        },
      );

      then(
        'its render names the registry as the fault, not the manifest, with the step, the cause, and the retry',
        () => {
          expect(error.message).toContain('could not reach the npm registry');
          expect(error.message).toContain('this is not a manifest defect');
          expect(error.message).toContain('retry once the registry answers');
          expect(error.message).toContain('ERR_PNPM_META_FETCH_FAIL');
          expect(error.message).toMatchSnapshot();
        },
      );
    });
  });
});

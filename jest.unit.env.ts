import { useFenceOfRealHome } from './src/.test/useFenceOfRealHome';

/**
 * .what = fence this worker's fs writes to the repo and temp dirs, and refuse a link into the real HOME
 * .why = a fixture that writes through a link out of those dirs can corrupt a human's real HOME
 */
useFenceOfRealHome();

/**
 * sanity check that unit tests are only run the 'test' environment
 *
 * usecases
 * - prevent polluting prod state with test data
 * - prevent executing financially impacting mutations
 */
if (
  (process.env.NODE_ENV !== 'test' || process.env.STAGE) &&
  process.env.I_KNOW_WHAT_IM_DOING !== 'true'
)
  throw new Error(`unit-test is not targeting stage 'test'`);

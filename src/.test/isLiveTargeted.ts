/**
 * .what = whether the `TEST_LIVE` flag names a live mechanism (e.g. `github`)
 * .why  = live tests run only when a named flag targets them (the three test
 *         tiers): ci never sets it, so ci needs no credential. once named, an
 *         absent token still throws: the flag is a demand for proof, never a skip
 */
export const isLiveTargeted = (input: { mechanism: 'github' }): boolean =>
  (process.env.TEST_LIVE ?? '')
    .split(',')
    .map((part) => part.trim())
    .includes(input.mechanism);

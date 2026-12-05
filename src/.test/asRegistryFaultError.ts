import { MalfunctionError } from 'helpful-errors';

/**
 * .what = the malfunction for a consumer install that could not reach the npm registry
 * .why  = a registry outage is no manifest defect, so it exits 1 (the system fixes it),
 *         never the exit 2 of a manifest red; the message is one treestruct that names the
 *         step and the retry, so it reads as one render beside the other error surfaces
 */
export const asRegistryFaultError = (input: {
  step: string;
  faultLine: string;
}) =>
  new MalfunctionError(
    [
      'the consumer install could not reach the npm registry',
      `   ├─ step: ${input.step}`,
      `   ├─ cause: ${input.faultLine}`,
      '   └─ fix: this is not a manifest defect; retry once the registry answers',
    ].join('\n'),
  );

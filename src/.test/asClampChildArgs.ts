import { ConstraintError } from 'helpful-errors';

/**
 * .what = read the named args of the fence clamp child from an argv
 * .why = the child takes `--link <path> --settings <path> --fence <on|off>`, and a reader of the
 *        child sees names, never argv positions
 * .note = an absent or bad arg is a ConstraintError, so the child can exit 2 for it like any refusal
 */
export const asClampChildArgs = (input: {
  argv: string[];
}): { link: string; settings: string; fence: 'on' | 'off' } => {
  const getValueOf = (flag: string): string | null => {
    const at = input.argv.indexOf(flag);
    return at === -1 ? null : (input.argv[at + 1] ?? null);
  };

  const link = getValueOf('--link');
  const settings = getValueOf('--settings');
  const fence = getValueOf('--fence');
  if (!link || !settings)
    throw new ConstraintError(
      'the clamp child needs --link <path> and --settings <path>',
      { argv: input.argv },
    );
  if (fence !== 'on' && fence !== 'off')
    throw new ConstraintError('the clamp child needs --fence <on|off>', {
      argv: input.argv,
    });
  return { link, settings, fence };
};

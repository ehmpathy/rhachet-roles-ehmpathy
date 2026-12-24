import fs from 'node:fs';

import { ConstraintError } from 'helpful-errors';

import { asClampChildArgs } from './asClampChildArgs';
import { useFenceOfRealHome } from './useFenceOfRealHome';

/**
 * .what = the child process of the fence clamp: do what the incident did, fenced or not
 * .why = the clamp proves the fence with no risk to the real HOME. it spawns this child with a
 *        sentinel dir that stands in for the real HOME; the child links into the sentinel and writes
 *        through the link. a fenced child is refused (exit 2); an unfenced child lands the write (exit 0)
 * .note = exit codes follow the skill convention: 2 = a ConstraintError, the refusal the clamp expects
 *         (a bad arg included); 1 = any other error, so a crash never reads as a refusal
 * .note = args: --link <path> --settings <path the link points at> --fence <on | off>
 */
try {
  const args = asClampChildArgs({ argv: process.argv.slice(2) });
  if (args.fence === 'on') useFenceOfRealHome();

  fs.symlinkSync(args.settings, args.link);
  fs.writeFileSync(args.link, '{ "swell": "clamped" }\n');
} catch (error) {
  if (!(error instanceof ConstraintError)) {
    console.error(error);
    process.exit(1);
  }
  console.log(error.message);
  process.exit(2);
}

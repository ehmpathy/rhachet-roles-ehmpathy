import { fileURLToPath } from 'node:url';

/**
 * .what = read the path out of a path argument of an fs call
 * .why = fs calls take a string, a Buffer, or a file URL for a path, or a file descriptor for an
 *        open file. the fence grades paths only: a descriptor names no path, and `open` is outside
 *        the reach of the fence (see useFenceOfRealHome), so a write through a descriptor is not graded
 */
export const asPathOfFsArg = (input: { arg: unknown }): string | null => {
  if (typeof input.arg === 'string') return input.arg;
  if (Buffer.isBuffer(input.arg)) return input.arg.toString();
  if (input.arg instanceof URL) return fileURLToPath(input.arg);
  return null;
};

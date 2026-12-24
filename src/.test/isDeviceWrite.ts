// the devices a test writes to: a write there cannot reach a home dir. /dev/shm and the rest of
// /dev carry real files, so they are not allowed
const PATHS_OF_DEVICES = [
  '/dev/null',
  '/dev/zero',
  '/dev/stdout',
  '/dev/stderr',
  '/dev/tty',
];
const DIR_OF_DESCRIPTORS = '/dev/fd/';

/**
 * .what = answer whether a real path is a device a test may write to
 * .why = a test writes to /dev/null or a standard stream, and no such write can reach a home dir.
 *        only these devices pass, never the whole of /dev
 */
export const isDeviceWrite = (input: { real: string }): boolean =>
  PATHS_OF_DEVICES.includes(input.real) ||
  input.real.startsWith(DIR_OF_DESCRIPTORS);

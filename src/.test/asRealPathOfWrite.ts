import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * .what = answer whether an error says "no such path" (absent entry, or a file where a dir was expected)
 * .why = the real path of a write target walks paths that do not exist yet; only an absent path is
 *        expected there, so every other error must surface
 */
const isAbsentPathError = (input: { error: unknown }): boolean =>
  typeof input.error === 'object' &&
  input.error !== null &&
  'code' in input.error &&
  (input.error.code === 'ENOENT' || input.error.code === 'ENOTDIR');

/**
 * .what = read the link record of a path, or null when the path is absent
 * .why = a link to an absent target has no real path, so the walk must read the link itself
 */
const getStatOfLinkOrNull = (input: { at: string }): fs.Stats | null => {
  try {
    return fs.lstatSync(input.at);
  } catch (error) {
    if (isAbsentPathError({ error })) return null;
    throw error;
  }
};

/**
 * .what = find the real path a write to `path` would reach, through every link on the way
 * .why = the fence grades where bytes land, not the path a caller typed. a link in a temp dir that
 *        points out of it lands the write outside. a target that does not exist yet (a new file, or a
 *        link to an absent target) still has a real path: the real parent plus the name, or the
 *        link's target
 * .note = a relative path is read against the cwd, as the write itself would
 * .note = a loop of links never ends this walk: every link of a loop exists, so the os throws ELOOP
 *         at the first read, and that error surfaces
 */
export const asRealPathOfWrite = (input: { path: string }): string => {
  const reach = (step: { at: string }): string => {
    // a path that exists answers at once
    try {
      return fs.realpathSync(step.at);
    } catch (error) {
      if (!isAbsentPathError({ error })) throw error;
    }

    // a path that is absent: the real parent plus the name
    const parent = path.dirname(step.at);
    if (parent === step.at) return step.at;
    const base = path.join(reach({ at: parent }), path.basename(step.at));

    // a link to an absent target still leads somewhere: follow it
    if (!getStatOfLinkOrNull({ at: base })?.isSymbolicLink()) return base;
    const to = fs.readlinkSync(base);
    return reach({
      at: path.isAbsolute(to) ? to : path.join(path.dirname(base), to),
    });
  };

  // walk the segments one by one: a `..` after a link goes up from the link's target, as the os does
  const typed = path.isAbsolute(input.path)
    ? input.path
    : `${process.cwd()}${path.sep}${input.path}`;
  const segments = typed
    .split(path.sep)
    .filter((segment) => segment !== '' && segment !== '.');
  const at = segments.reduce(
    (parent, segment) =>
      segment === '..'
        ? path.dirname(reach({ at: parent }))
        : path.join(parent, segment),
    path.sep,
  );
  return reach({ at });
};

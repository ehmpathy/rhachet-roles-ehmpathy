import * as fs from 'node:fs';

/**
 * .what = answer whether a real path is a regular file with an execute bit
 * .why = a link to a tool binary (a fixture PATH dir that links `node`, `npm`, `git`) is read to run,
 *        never written through. a settings file, a directory, and an absent path are not executables
 */
export const isExecutableFile = (input: { real: string }): boolean => {
  const stat = fs.statSync(input.real, { throwIfNoEntry: false });
  return stat !== undefined && stat.isFile() && (stat.mode & 0o111) !== 0;
};

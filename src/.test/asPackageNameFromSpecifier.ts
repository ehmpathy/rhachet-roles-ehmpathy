import { builtinModules } from 'module';

/**
 * .what = the npm package a module specifier loads, or null if it loads none
 * .why = a relative path, a path alias, and a node builtin need no manifest entry;
 *        every other specifier names a package the manifest must declare
 */
export const asPackageNameFromSpecifier = (input: {
  specifier: string;
}): string | null => {
  const { specifier } = input;

  // relative or absolute paths load this package's own files
  if (specifier.startsWith('.') || specifier.startsWith('/')) return null;

  // tsconfig path aliases point into this package's own src
  if (specifier.startsWith('@src/') || specifier.startsWith('@/')) return null;

  // `#` subpath imports load this package's own files, declared in its `imports` field
  if (specifier.startsWith('#')) return null;

  // node builtins ship with node
  if (specifier.startsWith('node:')) return null;
  const [firstSegment, secondSegment] = specifier.split('/');
  if (!firstSegment) return null;
  if (builtinModules.includes(firstSegment)) return null;

  // a scoped package spans two segments
  if (firstSegment.startsWith('@'))
    return secondSegment ? `${firstSegment}/${secondSegment}` : null;
  return firstSegment;
};

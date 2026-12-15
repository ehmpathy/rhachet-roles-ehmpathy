import type { RuntimeImportUndeclared } from './getAllRuntimeImportsUndeclared';

/**
 * .what = the fix lines for one undeclared runtime import
 * .why = each fix is a command a maintainer can paste: a package already in the
 *        manifest moves to `dependencies` and the lockfile refreshes at its extant pin;
 *        a package in no section installs fresh, at an exact version the maintainer picks
 *        (no paved verb looks one up, so the line names the registry page, never a raw command)
 */
const asFixLines = (input: {
  undeclared: RuntimeImportUndeclared;
  clampPath: string;
}): string[] => {
  const { undeclared } = input;
  const devOnlyLine = `└─ no consumer runs an importer: add the importer to DEV_ONLY_IMPORTERS in ${input.clampPath}, with its why`;
  if (!undeclared.declaredIn)
    return [
      `├─ a consumer runs an importer: rhx set.package.install --package ${undeclared.package} --at <version> --for prod --reason '<why>'`,
      `│  └─ <version>: the exact version the package page of the registry lists as latest`,
      devOnlyLine,
    ];
  return [
    `├─ a consumer runs an importer: move it from ${undeclared.declaredIn.section} into dependencies in package.json, then refresh the lockfile`,
    `│  └─ rhx set.package.upgrade --package ${undeclared.package} --to ${undeclared.declaredIn.version}`,
    devOnlyLine,
  ];
};

/**
 * .what = the tree of lines for one undeclared runtime import
 * .why = each package renders as its own branch, so a reader sees its pin, importers, and fix together
 */
const asPackageLines = (input: {
  undeclared: RuntimeImportUndeclared;
  isLast: boolean;
  clampPath: string;
}): string[] => {
  const { undeclared } = input;
  const branch = input.isLast ? '└─' : '├─';
  const indent = input.isLast ? '   ' : '│  ';
  const declaredIn = undeclared.declaredIn
    ? `${undeclared.declaredIn.section} @ ${undeclared.declaredIn.version}`
    : 'none';
  const importerLines = undeclared.importers.map(
    (importer, index) =>
      `│  ${index === undeclared.importers.length - 1 ? '└─' : '├─'} ${importer}`,
  );
  const fixLines = asFixLines({ undeclared, clampPath: input.clampPath }).map(
    (line) => `   ${line}`,
  );
  return [
    `${branch} ${undeclared.package}`,
    ...[
      `├─ declared in: ${declaredIn}`,
      `├─ imported by`,
      ...importerLines,
      `└─ fix, one of`,
      ...fixLines,
    ].map((line) => `${indent}${line}`),
  ];
};

/**
 * .what = the treestruct message for a set of undeclared runtime imports
 * .why = one read names each package, where it sits in the manifest, which shipped
 *        files load it, and the two exits — so the red is never a puzzle
 */
export const asRuntimeImportsUndeclaredMessage = (input: {
  undeclared: RuntimeImportUndeclared[];
  clampPath: string;
}): string => {
  const count = input.undeclared.length;
  const header =
    count === 1
      ? '1 runtime import is not a dependency'
      : `${count} runtime imports are not dependencies`;
  const body = input.undeclared.flatMap((undeclared, index) => {
    const isLast = index === count - 1;
    const lines = asPackageLines({
      undeclared,
      isLast,
      clampPath: input.clampPath,
    });
    return isLast ? lines : [...lines, '│'];
  });
  return [header, ...body.map((line) => `   ${line}`)].join('\n');
};

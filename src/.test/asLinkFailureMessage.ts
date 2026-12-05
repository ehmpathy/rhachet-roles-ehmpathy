/**
 * .what = the assertion message for a `rhachet roles link` that failed
 * .why = the red names the absent module and its importer, and points at the clamp, so a
 *        maintainer reads the cause and the fix in one screen before the raw output
 */
export const asLinkFailureMessage = (input: {
  result: { exitCode: number; stdout: string; stderr: string };
}): string => {
  const output = `${input.result.stdout}\n${input.result.stderr}`;
  const absentModule =
    output.match(/Cannot find module '([^']+)'/)?.[1] ?? null;
  const requiredBy =
    output.match(
      /node_modules\/rhachet-roles-ehmpathy\/(dist\/[^\s]+\.js)/,
    )?.[1] ?? null;
  const header = `expected \`rhachet roles link\` to exit 0, got ${input.result.exitCode}`;

  // a fault with no absent module is not a manifest defect, so name no manifest fix
  if (!absentModule)
    return [
      header,
      '   └─ no "Cannot find module" in its output; read the output below',
      '',
      'output:',
      output.trim(),
    ].join('\n');

  return [
    header,
    `   ├─ Cannot find module '${absentModule}'`,
    ...(requiredBy ? [`   ├─ required by: ${requiredBy}`] : []),
    '   └─ fix: a runtime import must be in dependencies — run `rhx git.repo.test --what integration --scope package.runtime-imports --mode apply` for the exact command',
    '',
    'output:',
    output.trim(),
  ].join('\n');
};

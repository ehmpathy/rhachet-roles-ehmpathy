/**
 * .what = render the roots as the child branches of a treestruct, one per line
 * .why = a refusal lists the roots under its own `roots` branch, and the last root closes the branch
 */
export const asTreestructOfRoots = (input: { roots: string[] }): string[] =>
  Array.from(input.roots, (root, index) =>
    index === input.roots.length - 1
      ? `   │  └─ ${root}`
      : `   │  ├─ ${root}`,
  );

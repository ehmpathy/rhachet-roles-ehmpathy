import ts from 'typescript';

/**
 * .what = the module specifier of one node, if the node loads a module at runtime
 * .why = a static import, a re-export, an import-equals, a dynamic import(), and a
 *        require() each load a module; a type-only form is erased at build and loads none
 */
const getOneValueSpecifierOfNode = (input: { node: ts.Node }): string | null => {
  const { node } = input;

  // static import — skip `import type …` and `import { type A, type B } …`
  if (ts.isImportDeclaration(node)) {
    if (!ts.isStringLiteral(node.moduleSpecifier)) return null;
    const clause = node.importClause;
    if (clause?.isTypeOnly) return null;
    const isEveryNameTypeOnly =
      !!clause &&
      !clause.name &&
      !!clause.namedBindings &&
      ts.isNamedImports(clause.namedBindings) &&
      clause.namedBindings.elements.length > 0 &&
      clause.namedBindings.elements.every((element) => element.isTypeOnly);
    if (isEveryNameTypeOnly) return null;
    return node.moduleSpecifier.text;
  }

  // re-export — skip `export type … from` and `export { type A, type B } from`
  if (ts.isExportDeclaration(node)) {
    if (node.isTypeOnly) return null;
    if (!node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier))
      return null;
    const isEveryExportTypeOnly =
      !!node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      node.exportClause.elements.length > 0 &&
      node.exportClause.elements.every((element) => element.isTypeOnly);
    if (isEveryExportTypeOnly) return null;
    return node.moduleSpecifier.text;
  }

  // import x = require('pkg')
  if (ts.isImportEqualsDeclaration(node)) {
    if (node.isTypeOnly) return null;
    if (!ts.isExternalModuleReference(node.moduleReference)) return null;
    const expression = node.moduleReference.expression;
    if (!ts.isStringLiteral(expression)) return null;
    return expression.text;
  }

  // import('pkg') and require('pkg')
  if (ts.isCallExpression(node)) {
    const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
    const isRequire =
      ts.isIdentifier(node.expression) && node.expression.text === 'require';
    if (!isDynamicImport && !isRequire) return null;
    const firstArgument = node.arguments[0];
    if (!firstArgument || !ts.isStringLiteralLike(firstArgument)) return null;
    return firstArgument.text;
  }

  return null;
};

/**
 * .what = the specifier of every node in a subtree that loads a module at runtime
 * .why = an import sits at the top of a file, a `require` or `import()` deep inside a call,
 *        so the walk visits every child, not only the statements at the root
 */
const getAllValueSpecifiersOfSubtree = (input: {
  node: ts.Node;
  file: ts.SourceFile;
}): string[] => {
  const own = getOneValueSpecifierOfNode({ node: input.node });
  const nested = input.node
    .getChildren(input.file)
    .flatMap((child) =>
      getAllValueSpecifiersOfSubtree({ node: child, file: input.file }),
    );
  return own === null ? nested : [own, ...nested];
};

/**
 * .what = every module specifier a typescript source loads at runtime
 * .why = the runtime-import clamp grades only what a consumer's node will load;
 *        a type import never reaches dist, so it never needs a dependency
 */
export const getAllValueImportSpecifiers = (input: {
  path: string;
  source: string;
}): string[] => {
  const file = ts.createSourceFile(
    input.path,
    input.source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  return getAllValueSpecifiersOfSubtree({ node: file, file });
};

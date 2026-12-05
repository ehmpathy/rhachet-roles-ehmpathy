import * as fs from 'fs';
import { MalfunctionError } from 'helpful-errors';
import * as path from 'path';
import ts from 'typescript';

import { asPackageNameFromSpecifier } from './asPackageNameFromSpecifier';
import { getAllValueImportSpecifiers } from './getAllValueImportSpecifiers';

/**
 * .what = a package that a shipped file loads at runtime, absent from `dependencies`
 * .why = three modules read this shape: the clamp, its message, and the clamp's test
 */
export type RuntimeImportUndeclared = {
  package: string;
  declaredIn: { section: string; version: string } | null;
  importers: string[];
};

/**
 * .what = the typescript diagnostic code for a config that matches no input file
 * .why = the clamp reports that case itself, with a hint, so it is not a config fault
 */
const TS_CODE_NO_INPUTS_FOUND = 18003;

/**
 * .what = the package manifest of a root dir, parsed
 * .why = a malformed or absent manifest must name the file and the cause, not throw a bare parse error
 */
const getOnePackageManifest = (input: {
  rootDir: string;
}): Record<string, Record<string, string> | undefined> => {
  const manifestPath = path.join(input.rootDir, 'package.json');
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    throw new MalfunctionError('package.json unreadable', {
      manifestPath,
      cause: error,
    });
  }
};

/**
 * .what = the source text of one shipped file
 * .why = the read is the one i/o of the import scan, so it sits apart from the transform
 */
const getOneSourceOfFile = (input: {
  rootDir: string;
  importer: string;
}): string => {
  try {
    return fs.readFileSync(path.join(input.rootDir, input.importer), 'utf-8');
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    throw new MalfunctionError('shipped source unreadable', {
      rootDir: input.rootDir,
      importer: input.importer,
      cause: error,
    });
  }
};

/**
 * .what = the shipped source paths of a parsed build config, relative to the package root
 * .why = a declaration file loads no module at runtime, so it is not graded
 */
const asShippedSourcePaths = (input: {
  fileNames: string[];
  rootDir: string;
}): string[] =>
  input.fileNames
    .filter((fileName) => !fileName.endsWith('.d.ts'))
    .map((fileName) => path.relative(input.rootDir, fileName))
    .sort();

/**
 * .what = the files the build ships, as paths relative to the package root
 * .why = read through typescript's own parse of tsconfig.build.json, so the clamp
 *        grades exactly the set the build emits and never drifts from its excludes
 */
const getAllShippedSourcePaths = (input: { rootDir: string }): string[] => {
  const configPath = path.join(input.rootDir, 'tsconfig.build.json');
  const configRead = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configRead.error)
    throw new MalfunctionError('tsconfig.build.json unreadable', {
      configPath,
      cause: new Error(
        ts.flattenDiagnosticMessageText(configRead.error.messageText, '\n'),
      ),
    });
  const configParsed = ts.parseJsonConfigFileContent(
    configRead.config,
    ts.sys,
    input.rootDir,
  );

  // halt on a config fault, since a broken config can narrow the set the clamp grades
  const configFaults = configParsed.errors.filter(
    (fault) => fault.code !== TS_CODE_NO_INPUTS_FOUND,
  );
  if (configFaults.length)
    throw new MalfunctionError('tsconfig.build.json has config faults', {
      configPath,
      cause: new Error(
        configFaults
          .map((fault) =>
            ts.flattenDiagnosticMessageText(fault.messageText, '\n'),
          )
          .join('\n'),
      ),
    });
  return asShippedSourcePaths({
    fileNames: configParsed.fileNames,
    rootDir: input.rootDir,
  });
};

/**
 * .what = one (package, importer) pair per package a list of specifiers loads
 * .why = the clamp grades a package by its importers, so each pair keeps the file it came from
 */
const asImportPairsFromSpecifiers = (input: {
  specifiers: string[];
  importer: string;
}): { package: string; importer: string }[] =>
  input.specifiers
    .map((specifier) => asPackageNameFromSpecifier({ specifier }))
    .filter((name): name is string => name !== null)
    .map((name) => ({ package: name, importer: input.importer }));

/**
 * .what = each package one shipped file loads at runtime, paired with that file
 * .why = reads the file, scans its value imports, and keeps the file beside each package
 */
const getAllImportPairsOfFile = (input: {
  rootDir: string;
  importer: string;
}): { package: string; importer: string }[] =>
  asImportPairsFromSpecifiers({
    specifiers: getAllValueImportSpecifiers({
      path: input.importer,
      source: getOneSourceOfFile(input),
    }),
    importer: input.importer,
  });

/**
 * .what = the shipped paths a consumer's node can load, without the files a human declared dev-only
 * .why = a dev-only file never reaches a consumer's node, so its imports are not graded
 */
const getAllPathsNotDevOnly = (input: {
  shippedPaths: string[];
  devOnlyImporters: { path: string; why: string }[];
}): string[] => {
  const devOnlyPaths = asDevOnlyPathSet({
    devOnlyImporters: input.devOnlyImporters,
  });
  return input.shippedPaths.filter((importer) => !devOnlyPaths.has(importer));
};

/**
 * .what = the paths of the dev-only importers, as a set
 * .why = a path lookup answers "is this file dev-only" in one step
 */
const asDevOnlyPathSet = (input: {
  devOnlyImporters: { path: string; why: string }[];
}): Set<string> => new Set(input.devOnlyImporters.map((entry) => entry.path));

/**
 * .what = the pairs of every listed file
 * .why = one list of paths in, one flat list of pairs out
 */
const getAllImportPairsOfPaths = (input: {
  rootDir: string;
  paths: string[];
}): { package: string; importer: string }[] =>
  input.paths.flatMap((importer) =>
    getAllImportPairsOfFile({ rootDir: input.rootDir, importer }),
  );

/**
 * .what = the names of the packages the host supplies, as a set
 * .why = a name lookup answers "does the host supply this package" in one step
 */
const asHostNameSet = (input: {
  hostPackages: { name: string; why: string }[];
}): Set<string> => new Set(input.hostPackages.map((entry) => entry.name));

/**
 * .what = whether a consumer's install would miss the package of a pair
 * .why = a package is covered when it is a dependency or the host supplies it
 */
const isPairUndeclared = (input: {
  pair: { package: string; importer: string };
  dependencies: Record<string, string>;
  hostNames: Set<string>;
}): boolean =>
  !(input.pair.package in input.dependencies) &&
  !input.hostNames.has(input.pair.package);

/**
 * .what = the pairs whose package is neither a dependency nor supplied by the host
 * .why = only these can fail a consumer's install with `Cannot find module`
 */
const getAllPairsUndeclared = (input: {
  pairs: { package: string; importer: string }[];
  dependencies: Record<string, string>;
  hostPackages: { name: string; why: string }[];
}): { package: string; importer: string }[] => {
  const hostNames = asHostNameSet({ hostPackages: input.hostPackages });
  return input.pairs.filter((pair) =>
    isPairUndeclared({ pair, dependencies: input.dependencies, hostNames }),
  );
};

/**
 * .what = group pairs by package, each with its devDependencies pin if it has one
 * .why = the fix for a devDependency casts that pin, so a maintainer pastes the line as is
 */
const asRuntimeImportsUndeclared = (input: {
  pairs: { package: string; importer: string }[];
  devDependencies: Record<string, string>;
}): RuntimeImportUndeclared[] =>
  [...new Set(input.pairs.map((pair) => pair.package))]
    .sort()
    .map((name) => {
      const devVersion = input.devDependencies[name];
      return {
        package: name,
        declaredIn: devVersion
          ? { section: 'devDependencies', version: devVersion }
          : null,
        importers: [
          ...new Set(
            input.pairs
              .filter((pair) => pair.package === name)
              .map((pair) => pair.importer),
          ),
        ].sort(),
      };
    });

/**
 * .what = every package a shipped file loads at runtime that `dependencies` omits
 * .why = this repo's own node_modules carries every devDependency, so its suite
 *        cannot see a runtime import declared only for dev; a consumer's install can,
 *        and fails with `Cannot find module`. this reads the gap offline, in seconds
 */
export const getAllRuntimeImportsUndeclared = (input: {
  rootDir: string;
  devOnlyImporters: { path: string; why: string }[];
  hostPackages: { name: string; why: string }[];
}): RuntimeImportUndeclared[] => {
  // read the manifest
  const manifest = getOnePackageManifest({ rootDir: input.rootDir });

  // halt if the build ships no file, since a clamp over no file would pass for any manifest
  const shippedPaths = getAllShippedSourcePaths({ rootDir: input.rootDir });
  if (shippedPaths.length === 0)
    throw new MalfunctionError(
      [
        'tsconfig.build.json matched no source file',
        `   ├─ rootDir: ${input.rootDir}`,
        '   └─ fix: check the include and exclude globs of tsconfig.build.json',
      ].join('\n'),
    );

  // collect each (package, importer) pair from the shipped, non-dev-only files
  const pairs = getAllImportPairsOfPaths({
    rootDir: input.rootDir,
    paths: getAllPathsNotDevOnly({
      shippedPaths,
      devOnlyImporters: input.devOnlyImporters,
    }),
  });

  // keep the pairs a consumer's install would miss, then group them by package
  const pairsUndeclared = getAllPairsUndeclared({
    pairs,
    dependencies: manifest['dependencies'] ?? {},
    hostPackages: input.hostPackages,
  });
  return asRuntimeImportsUndeclared({
    pairs: pairsUndeclared,
    devDependencies: manifest['devDependencies'] ?? {},
  });
};

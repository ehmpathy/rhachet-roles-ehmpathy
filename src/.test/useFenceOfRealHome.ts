import fs from 'node:fs';

import { asPathOfFsArg } from './asPathOfFsArg';
import { assertLinkOutsideRealHome } from './assertLinkOutsideRealHome';
import { assertRootsExcludeRealHome } from './assertRootsExcludeRealHome';
import { assertWriteInsideRoots } from './assertWriteInsideRoots';

// where the unwrapped fs calls are kept, on the shared fs object, so every call wraps the original
// and never an earlier wrapper
const ORIGINALS = Symbol.for(
  'rhachet-roles-ehmpathy.useFenceOfRealHome.originals',
);

// the fs calls whose first argument is the path written, and those whose second is
const NAMES_OF_WRITE_AT_FIRST = ['writeFile', 'appendFile', 'mkdir'];
const NAMES_OF_WRITE_AT_SECOND = ['copyFile', 'cp', 'rename'];

/**
 * .what = wrap one fs call, so a check runs before the call reaches the disk
 * .why = the promise form must reject, never throw, so a caller that awaits it reads a refusal the
 *        way it reads any other fs error
 * .note = the wrap is always over the original call. jest runs the setup file once per test file, in
 *         a fresh module registry with its own copy of `process.env`, while the fs core module is
 *         shared by every file of the worker. a wrapper left from an earlier file would keep that
 *         file's registry (its ConstraintError class, its env), so each file replaces it
 * .note = deliberate mutation: the originals record lives on the shared fs object, one entry per call name
 */
const wrapFsCall = (input: {
  on: object;
  name: string;
  form: 'direct' | 'promise';
  check: (args: unknown[]) => void;
}): void => {
  // find the unwrapped call, and keep it for the next wrap
  const originals: Record<string, unknown> =
    Reflect.get(input.on, ORIGINALS) ?? {};
  Reflect.set(input.on, ORIGINALS, originals);
  const original = originals[input.name] ?? Reflect.get(input.on, input.name);
  if (typeof original !== 'function') return;
  originals[input.name] = original;

  // build the wrap: check first, then the original call
  const wrapped =
    input.form === 'promise'
      ? async (...args: unknown[]) => {
          input.check(args);
          return Reflect.apply(original, input.on, args);
        }
      : (...args: unknown[]) => {
          input.check(args);
          return Reflect.apply(original, input.on, args);
        };

  // install the wrap on the shared object
  Reflect.set(input.on, input.name, wrapped);
};

/**
 * .what = fence the fs write calls of this process to the roots, and refuse a link into the real HOME
 * .why = a test that writes through a link that leads out of the repo and temp dirs can corrupt a
 *        human's real HOME (claude settings, twice). the fs core module is one shared object, so one
 *        wrap in the jest worker reaches every fixture, in each of the sync, callback, and promise forms
 * .note = reach: writeFile, appendFile, mkdir, copyFile, cp, rename, symlink. a stream
 *         (createWriteStream) is not wrapped: only perfeval runners use one, never a test file.
 *         `open` and `truncate` are not wrapped either: no fixture here writes through them
 * .note = deletions (rm, rmdir, unlink) and the source of a rename are not graded: each acts on the
 *         entry itself, never through a link, so a delete or a rename of a link built in a temp dir
 *         is no write into its target. the fence guards the write through a link
 * .note = chmod, utimes, link, and mkdtemp are not wrapped either: chmod and utimes follow a link and
 *         change the metadata of its target, link shares an inode, and mkdtemp makes a dir where its
 *         path points. no fixture here calls them, and a change of metadata is no write of bytes;
 *         wrap each at the first fixture that needs one
 * .note = a refusal throws at the call in the callback form too, as node does for a bad arg, so a
 *         fixture that reaches outside the roots stops at the line that did it
 * .note = a call absent on this node (an older fs without `cp`) is left unwrapped: a fixture that
 *         cannot call it cannot write through it
 *         a child process cannot be fenced; the HOME pin covers its `$HOME` writes, and the link
 *         refusal means no link to a settings file, a dir, or an absent path under the real HOME
 *         exists for it to write through. a link to an executable file under the real HOME (a
 *         tool of fnm or nvm) is allowed, since it is run and never written through: the residual
 *         risk is a child that writes to that tool, which no fixture here does
 * .note = a second call replaces the wrap, never adds a layer (see wrapFsCall)
 * .note = the module is fenced through the default import, which is the shared object. a namespace
 *         import (`import * as fs`) is a copy, and a patch on a copy reaches nobody
 */
export const useFenceOfRealHome = (): void => {
  // a fence with a root that contains the real HOME would refuse no write: halt at install
  assertRootsExcludeRealHome();

  const forms = [
    { on: fs, form: 'direct' as const, suffixes: ['', 'Sync'] },
    { on: fs.promises, form: 'promise' as const, suffixes: [''] },
  ];
  for (const { on, form, suffixes } of forms)
    for (const suffix of suffixes) {
      const at = { on, form, suffix };
      wrapWritesAtArg({ ...at, names: NAMES_OF_WRITE_AT_FIRST, index: 0 });
      wrapWritesAtArg({ ...at, names: NAMES_OF_WRITE_AT_SECOND, index: 1 });
      wrapSymlink(at);
    }
};

/**
 * .what = wrap the calls that write the path at one argument index
 * .why = `cp` grades its dest (the second argument), never its source: a copy from outside the roots is a read
 */
const wrapWritesAtArg = (input: {
  on: object;
  form: 'direct' | 'promise';
  suffix: string;
  names: string[];
  index: number;
}): void =>
  input.names.forEach((base) =>
    wrapFsCall({
      on: input.on,
      form: input.form,
      name: base + input.suffix,
      check: (args) => {
        const path = asPathOfFsArg({ arg: args[input.index] });
        if (path !== null) assertWriteInsideRoots({ path });
      },
    }),
  );

/**
 * .what = wrap symlink: the link is a write inside the roots, and its target stays out of the real HOME
 */
const wrapSymlink = (input: {
  on: object;
  form: 'direct' | 'promise';
  suffix: string;
}): void =>
  wrapFsCall({
    on: input.on,
    form: input.form,
    name: 'symlink' + input.suffix,
    check: (args) => {
      const target = asPathOfFsArg({ arg: args[0] });
      const link = asPathOfFsArg({ arg: args[1] });
      if (link === null) return;
      assertWriteInsideRoots({ path: link });
      if (target !== null) assertLinkOutsideRealHome({ target, link });
    },
  });

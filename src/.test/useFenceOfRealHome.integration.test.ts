import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { assertLinkOutsideRealHome } from './assertLinkOutsideRealHome';
import { assertWriteInsideRoots } from './assertWriteInsideRoots';

/**
 * .what = set env keys for each test of a block, and put them back after
 * .why = the fence reads its seam (TEST_FENCE_*) on each call, so a test narrows the roots or stands
 *        in a real HOME for one block, and no key leaks into the next test file of the worker
 */
const useEnvOverride = (input: { env: Record<string, string> }): void => {
  const before = Object.fromEntries(
    Array.from(Object.keys(input.env), (key) => [key, process.env[key]]),
  );

  // .note = deliberate mutation: the seam is process.env, put back after each test
  beforeEach(() => {
    Object.assign(process.env, input.env);
  });
  afterEach(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      if (value !== undefined) process.env[key] = value;
    }
  });
};

/**
 * .what = answer whether a link sits at a path
 * .why = a refusal must leave no link behind, and a test reads the path itself, never what it points at
 */
const isLinkAt = (input: { at: string }): boolean =>
  fs.lstatSync(input.at, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;

/**
 * .what = mask the per-run parts of a refusal, so its snapshot is stable
 * .why = a temp dir and a file name differ on each run, and the rest of the refusal is the contract
 * .note = masks apply in order, so list the longer path first
 */
const asMaskedMessage = (input: {
  message: string;
  masks: { from: string; to: string }[];
}): string =>
  input.masks.reduce(
    (message, mask) => message.split(mask.from).join(mask.to),
    input.message,
  );

describe('useFenceOfRealHome', () => {
  given('[case1] a jest worker with HOME pinned', () => {
    when('[t0] a child writes $HOME/.rhachet/storage/<probe>', () => {
      const probe = `probe-${randomUUID()}`;
      const spawned = spawnSync('bash', [
        '-c',
        `mkdir -p "$HOME/.rhachet/storage" && echo wave > "$HOME/.rhachet/storage/${probe}"`,
      ]);

      then('the write succeeds', () => {
        expect(spawned.status).toBe(0);
      });
      then('the file lands under the per-run HOME', () => {
        expect(process.env.HOME).not.toEqual(os.userInfo().homedir);
        expect(
          fs.existsSync(
            path.join(process.env.HOME!, '.rhachet/storage', probe),
          ),
        ).toBe(true);
      });
      then('the real HOME has no such file', () => {
        expect(
          fs.existsSync(
            path.join(os.userInfo().homedir, '.rhachet/storage', probe),
          ),
        ).toBe(false);
      });
    });
  });

  given('[case2] a work dir whose settings link leads outside the roots', () => {
    // the roots narrow to the work dir; a peer dir of the same temp dir is the outside
    const tempDir = fs.realpathSync(genTempDir({ slug: 'fence-link-out' }));
    const workDir = path.join(tempDir, 'work');
    const outsideTarget = path.join(tempDir, 'outside', 'settings.json');
    const linkPath = path.join(workDir, 'settings.json');
    const before = '{ "hooks": "v1" }\n';
    useEnvOverride({ env: { TEST_FENCE_ROOTS: workDir } });
    beforeAll(() => {
      fs.mkdirSync(workDir, { recursive: true });
      fs.mkdirSync(path.dirname(outsideTarget), { recursive: true });
      fs.writeFileSync(outsideTarget, before);
      fs.symlinkSync(outsideTarget, linkPath);
    });

    when('[t0] a fixture writes through the link', () => {
      then('it throws a ConstraintError that names the path and the fix', () => {
        const error = getError(() => fs.writeFileSync(linkPath, '{}'));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'a test may not write outside the repo or temp dir',
        );
        expect(error.message).toContain(`real: ${outsideTarget}`);
      });
      then('the refusal reads as a treestruct, with path and real apart', () => {
        const error = getError(() => fs.writeFileSync(linkPath, '{}'));
        expect(
          asMaskedMessage({
            message: error.message,
            masks: [{ from: tempDir, to: '<temp>' }],
          }),
        ).toMatchSnapshot();
      });
      then('the target keeps its bytes', () => {
        expect(fs.readFileSync(outsideTarget, 'utf-8')).toEqual(before);
      });
    });

    when('[t1] a fixture writes through the link in the promise form', () => {
      then('it rejects with the same ConstraintError', async () => {
        const error = await getError(fs.promises.writeFile(linkPath, '{}'));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.readFileSync(outsideTarget, 'utf-8')).toEqual(before);
      });
    });

    when('[t2] a fixture writes through the link in the callback form', () => {
      then('it throws before the call reaches the disk', () => {
        const error = getError(() => fs.writeFile(linkPath, '{}', () => {}));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.readFileSync(outsideTarget, 'utf-8')).toEqual(before);
      });
    });

    when('[t3] a fixture copies, renames, and appends onto the link', () => {
      then('each is refused', () => {
        const source = path.join(workDir, 'source.txt');
        fs.writeFileSync(source, 'reef');
        expect(
          getError(() => fs.copyFileSync(source, linkPath)),
        ).toBeInstanceOf(ConstraintError);
        expect(
          getError(() => fs.renameSync(source, linkPath)),
        ).toBeInstanceOf(ConstraintError);
        expect(
          getError(() => fs.appendFileSync(linkPath, 'more')),
        ).toBeInstanceOf(ConstraintError);
        expect(fs.readFileSync(outsideTarget, 'utf-8')).toEqual(before);
      });
    });
  });

  given('[case3] the real HOME from passwd', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'fence-link-home' }));

    when('[t0] a fixture links to <real HOME>/.claude/settings.json', () => {
      const linkPath = path.join(tempDir, 'to-real-home');
      const target = path.join(os.userInfo().homedir, '.claude/settings.json');

      then('it throws a ConstraintError, and no link exists', () => {
        const error = getError(() => fs.symlinkSync(target, linkPath));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'a test may not link into the real HOME',
        );
        expect(isLinkAt({ at: linkPath })).toBe(false);
      });
    });

    when('[t1] a fixture links to <process.env.HOME>/.claude/settings.json', () => {
      const linkPath = path.join(tempDir, 'to-run-home');

      then('the link is built', () => {
        fs.symlinkSync(
          path.join(process.env.HOME!, '.claude/settings.json'),
          linkPath,
        );
        expect(isLinkAt({ at: linkPath })).toBe(true);
      });
    });
  });

  given('[case4] a temp dir with an inner link (a -> b, both in the temp dir)', () => {
    const tempDir = genTempDir({ slug: 'fence-inside' });

    when('[t0] a fixture writes direct, then through the inner link', () => {
      then('both writes land', () => {
        fs.symlinkSync('b', path.join(tempDir, 'a'));
        fs.writeFileSync(path.join(tempDir, 'b'), 'wave');
        fs.writeFileSync(path.join(tempDir, 'a'), 'swell');
        expect(fs.readFileSync(path.join(tempDir, 'b'), 'utf-8')).toEqual(
          'swell',
        );
      });
    });

    when('[t1] a fixture links to /nonexistent/turtle/settings.json', () => {
      then('the link is built', () => {
        fs.symlinkSync(
          '/nonexistent/turtle/settings.json',
          path.join(tempDir, 'gone'),
        );
        expect(isLinkAt({ at: path.join(tempDir, 'gone') })).toBe(true);
      });
    });

    when('[t2] a fixture writes to /dev/null', () => {
      then('the write proceeds', () => {
        expect(() => fs.writeFileSync('/dev/null', 'foam')).not.toThrow();
      });
    });

    when('[t5] a fixture writes to a standard stream, a link to a pty or a pipe', () => {
      then('the guard passes: the device is graded by the path as typed', () => {
        // the guard runs alone: a real write to a redirected stream would truncate its log
        expect(() =>
          assertWriteInsideRoots({ path: '/dev/stdout' }),
        ).not.toThrow();
        expect(() =>
          assertWriteInsideRoots({ path: '/dev/stderr' }),
        ).not.toThrow();
      });
    });

    when('[t6] a fixture writes under /dev/shm', () => {
      then('the write is refused: only the devices of a test pass', () => {
        const error = getError(() =>
          fs.writeFileSync('/dev/shm/reef-notes.txt', 'x'),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync('/dev/shm/reef-notes.txt')).toBe(false);
      });
    });
  });

  given('[case5] the real HOME stood in as the parent of the repo root (the seam)', () => {
    const repoRoot = fs.realpathSync(process.cwd());
    const tempDir = genTempDir({ slug: 'fence-root-in-home' });
    const dirOfRepoFiles = path.join(repoRoot, '.temp');
    const repoFile = path.join(dirOfRepoFiles, `case4.c20.${randomUUID()}.txt`);
    const peerPath = path.join(
      path.dirname(repoRoot),
      `peer-${randomUUID()}.txt`,
    );
    // the roots narrow to the repo and the temp dir, so the case is the same where the repo sits under /tmp
    useEnvOverride({
      env: {
        TEST_FENCE_REAL_HOME: path.dirname(repoRoot),
        TEST_FENCE_ROOTS: [repoRoot, fs.realpathSync(tempDir)].join(
          path.delimiter,
        ),
      },
    });

    // a red run (fence absent) would land these two files; clear them either way
    afterAll(() => {
      fs.rmSync(repoFile, { force: true });
      fs.rmSync(peerPath, { force: true });
    });

    when('[t3] a fixture writes into the repo, and links from the temp dir into the repo', () => {
      then('both proceed: the root check runs before the real-HOME check', () => {
        fs.mkdirSync(dirOfRepoFiles, { recursive: true });
        fs.writeFileSync(repoFile, 'reef');
        fs.symlinkSync(repoFile, path.join(tempDir, 'into-repo'));
        expect(
          fs.readFileSync(path.join(tempDir, 'into-repo'), 'utf-8'),
        ).toEqual('reef');
      });
    });

    when('[t4] a fixture writes to a peer path of the repo under the stand-in home', () => {
      then('the write is refused: outside every root', () => {
        const error = getError(() => fs.writeFileSync(peerPath, 'riptide'));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(peerPath)).toBe(false);
      });
      then('a link to the peer path is refused: under the real HOME, outside every root', () => {
        const error = getError(() =>
          fs.symlinkSync(peerPath, path.join(tempDir, 'to-peer')),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'a test may not link into the real HOME',
        );
      });
    });
  });

  given('[case6] a relative path that leaves the repo', () => {
    const name = `reef-notes-${randomUUID()}.txt`;
    const landedAt = path.join(path.dirname(process.cwd()), name);

    // the roots narrow to the repo, so the snapshot never lists a host temp dir
    useEnvOverride({ env: { TEST_FENCE_ROOTS: process.cwd() } });

    // a red run (fence absent) would land the file; clear it either way
    afterAll(() => {
      fs.rmSync(landedAt, { force: true });
    });

    when('[t0] a fixture writes ../<file> from the repo', () => {
      then('it is refused, and no file lands', () => {
        const error = getError(() => fs.writeFileSync(`../${name}`, 'x'));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(landedAt)).toBe(false);
      });
      then('the refusal reads as a treestruct, with the typed path and the real one', () => {
        const error = getError(() => fs.writeFileSync(`../${name}`, 'x'));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(
          asMaskedMessage({
            message: error.message,
            masks: [
              { from: fs.realpathSync(process.cwd()), to: '<repo>' },
              { from: fs.realpathSync(path.dirname(process.cwd())), to: '<peer-of-repo>' },
              { from: name, to: '<name>' },
            ],
          }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case7] fixed roots and a fixed real HOME, none on disk', () => {
    useEnvOverride({
      env: {
        TEST_FENCE_ROOTS: [
          '/nonexistent/roots/repo',
          '/nonexistent/roots/tmp',
        ].join(path.delimiter),
        TEST_FENCE_REAL_HOME: '/nonexistent/home/seaturtle',
      },
    });

    when('[t0] a write lands outside the roots', () => {
      then('the refusal reads as a treestruct', () => {
        const error = getError(() =>
          assertWriteInsideRoots({
            path: '/nonexistent/elsewhere/reef-notes.txt',
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toMatchSnapshot();
      });
    });

    when('[t1] a link points under the real HOME', () => {
      then('the refusal reads as a treestruct', () => {
        const error = getError(() =>
          assertLinkOutsideRealHome({
            target: '/nonexistent/home/seaturtle/.claude/settings.json',
            link: '/nonexistent/roots/tmp/work/settings.of.grove.json',
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case8] a real HOME stood in outside the roots, with a tool and a settings file', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'fence-link-tool' }));
    const workDir = path.join(tempDir, 'work');
    const homeDir = path.join(tempDir, 'home');
    const tool = path.join(homeDir, '.local/bin/tool');
    const settings = path.join(homeDir, '.claude/settings.json');
    useEnvOverride({
      env: { TEST_FENCE_ROOTS: workDir, TEST_FENCE_REAL_HOME: homeDir },
    });
    beforeAll(() => {
      fs.mkdirSync(workDir, { recursive: true });
      fs.mkdirSync(path.dirname(tool), { recursive: true });
      fs.mkdirSync(path.dirname(settings), { recursive: true });
      fs.writeFileSync(tool, '#!/bin/sh\n');
      fs.chmodSync(tool, 0o755);
      fs.writeFileSync(settings, '{}\n');
    });

    when('[t0] a fixture links to an executable file under the real HOME', () => {
      then('the link is built: a tool is run, never written through', () => {
        const linkPath = path.join(workDir, 'tool');
        fs.symlinkSync(tool, linkPath);
        expect(isLinkAt({ at: linkPath })).toBe(true);
      });
    });

    when('[t1] a fixture links to a settings file under the real HOME', () => {
      then('it is refused, and no link exists', () => {
        const linkPath = path.join(workDir, 'settings.json');
        const error = getError(() => fs.symlinkSync(settings, linkPath));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(isLinkAt({ at: linkPath })).toBe(false);
      });
    });

    when('[t2] a fixture links to a dir under the real HOME', () => {
      then('it is refused: a dir is no executable file', () => {
        const linkPath = path.join(workDir, 'claude-dir');
        const error = getError(() =>
          fs.symlinkSync(path.dirname(settings), linkPath),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(isLinkAt({ at: linkPath })).toBe(false);
        expect(
          asMaskedMessage({
            message: error.message,
            masks: [{ from: tempDir, to: '<temp>' }],
          }),
        ).toMatchSnapshot();
      });
    });

    when('[t3] a fixture links to a path under the real HOME that is absent', () => {
      then('it is refused: a child could create the file through the link', () => {
        const linkPath = path.join(workDir, 'absent');
        const error = getError(() =>
          fs.symlinkSync(path.join(homeDir, '.claude/absent.json'), linkPath),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(isLinkAt({ at: linkPath })).toBe(false);
        expect(
          asMaskedMessage({
            message: error.message,
            masks: [{ from: tempDir, to: '<temp>' }],
          }),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case9] two links that point at each other', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'fence-link-loop' }));
    const linkA = path.join(tempDir, 'a');
    const linkB = path.join(tempDir, 'b');
    useEnvOverride({ env: { TEST_FENCE_ROOTS: tempDir } });
    beforeAll(() => {
      fs.symlinkSync(linkB, linkA);
      fs.symlinkSync(linkA, linkB);
    });

    when('[t0] a fixture writes through the loop', () => {
      then('the os error surfaces, and the write never lands', () => {
        const error = getError(() => fs.writeFileSync(linkA, 'foam'));
        expect(error.message).toContain('ELOOP');
        expect(
          asMaskedMessage({
            message: error.message,
            masks: [{ from: tempDir, to: '<temp>' }],
          }),
        ).toContain('<temp>/a');
      });
    });
  });

  given('[case10] three roots, none on disk', () => {
    useEnvOverride({
      env: {
        TEST_FENCE_ROOTS: [
          '/nonexistent/roots/repo',
          '/nonexistent/roots/tmp',
          '/nonexistent/roots/os-tmp',
        ].join(path.delimiter),
      },
    });

    when('[t0] a write lands outside the roots', () => {
      then('every root is listed, and the last one closes the list', () => {
        const error = getError(() =>
          assertWriteInsideRoots({
            path: '/nonexistent/elsewhere/reef-notes.txt',
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toMatchSnapshot();
      });
    });
  });

  given('[case11] each wrapped call, in each form, aimed outside the roots', () => {
    const workDir = fs.realpathSync(genTempDir({ slug: 'fence-each-call' }));
    const sourcePath = path.join(workDir, 'source.txt');
    const outside = (input: { slug: string }): string =>
      path.join(path.dirname(process.cwd()), `${input.slug}-${randomUUID()}`);
    const outsidePaths: string[] = [];
    const genOutside = (input: { slug: string }): string => {
      const outsidePath = outside(input);
      outsidePaths.push(outsidePath);
      return outsidePath;
    };
    useEnvOverride({ env: { TEST_FENCE_ROOTS: workDir } });
    beforeAll(() => {
      fs.writeFileSync(sourcePath, 'reef');
    });

    // a red run (fence absent) would land these; clear them either way
    afterAll(() => {
      outsidePaths.forEach((outsidePath) =>
        fs.rmSync(outsidePath, { force: true, recursive: true }),
      );
    });

    when('[t0] a fixture calls mkdir or cp aimed outside the roots', () => {
      then('mkdirSync is refused, and no dir lands', () => {
        const dir = genOutside({ slug: 'dir' });
        const error = getError(() => fs.mkdirSync(dir));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dir)).toBe(false);
      });
      then('fs.promises.mkdir is refused', async () => {
        const dir = genOutside({ slug: 'dir-promise' });
        const error = await getError(fs.promises.mkdir(dir));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dir)).toBe(false);
      });
      then('cpSync is refused on its dest, the second path', () => {
        const dest = genOutside({ slug: 'cp' });
        const error = getError(() => fs.cpSync(sourcePath, dest));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dest)).toBe(false);
      });
      then('fs.promises.cp is refused on its dest', async () => {
        const dest = genOutside({ slug: 'cp-promise' });
        const error = await getError(fs.promises.cp(sourcePath, dest));
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dest)).toBe(false);
      });
      then('cpSync from outside the roots into them proceeds: only the dest is graded', () => {
        const dest = path.join(workDir, 'package.copy.json');
        fs.cpSync(path.join(process.cwd(), 'package.json'), dest);
        expect(fs.existsSync(dest)).toBe(true);
      });
    });

    when('[t1] a fixture calls the callback or promise form aimed outside the roots', () => {
      then('copyFile (callback) is refused at the call', () => {
        const dest = genOutside({ slug: 'copy-callback' });
        const error = getError(() =>
          fs.copyFile(sourcePath, dest, () => undefined),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dest)).toBe(false);
      });
      then('rename (callback) is refused at the call', () => {
        const dest = genOutside({ slug: 'rename-callback' });
        const error = getError(() =>
          fs.rename(sourcePath, dest, () => undefined),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dest)).toBe(false);
        expect(fs.existsSync(sourcePath)).toBe(true);
      });
      then('appendFile (callback) is refused at the call', () => {
        const dest = genOutside({ slug: 'append-callback' });
        const error = getError(() =>
          fs.appendFile(dest, 'x', () => undefined),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(fs.existsSync(dest)).toBe(false);
      });
      then('fs.promises.copyFile, rename, appendFile, and symlink are refused', async () => {
        const destCopy = genOutside({ slug: 'copy-promise' });
        const destRename = genOutside({ slug: 'rename-promise' });
        const destAppend = genOutside({ slug: 'append-promise' });
        const destLink = genOutside({ slug: 'link-promise' });
        const errors = await Promise.all([
          getError(fs.promises.copyFile(sourcePath, destCopy)),
          getError(fs.promises.rename(sourcePath, destRename)),
          getError(fs.promises.appendFile(destAppend, 'x')),
          getError(fs.promises.symlink(sourcePath, destLink)),
        ]);
        errors.forEach((error) => expect(error).toBeInstanceOf(ConstraintError));
        [destCopy, destRename, destAppend, destLink].forEach((dest) =>
          expect(fs.existsSync(dest)).toBe(false),
        );
        expect(fs.existsSync(sourcePath)).toBe(true);
      });
    });
  });
});

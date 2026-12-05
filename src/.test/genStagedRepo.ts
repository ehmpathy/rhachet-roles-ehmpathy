import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { genTempDir } from 'test-fns';

/**
 * .what = a fresh git repo with each given file written and staged
 * .why  = a pre-commit hook reads the index, so a hook test needs real staged blobs;
 *         one helper builds that scene for every hook suite
 * .note = a named blob is then damaged: its loose object is dropped, so git cannot read it
 */
export const genStagedRepo = (input: {
  slug: string;
  files: Record<string, string>;
  blobDamagedOf: string | null;
}): { cwd: string } => {
  const cwd = genTempDir({ slug: input.slug, git: true });
  for (const [relPath, content] of Object.entries(input.files)) {
    fs.mkdirSync(path.dirname(path.join(cwd, relPath)), { recursive: true });
    fs.writeFileSync(path.join(cwd, relPath), content);
    spawnSync('git', ['add', relPath], { cwd });
  }

  // drop the staged blob's loose object, so git cannot read the staged content
  if (input.blobDamagedOf) {
    const sha = spawnSync('git', ['rev-parse', `:${input.blobDamagedOf}`], {
      cwd,
      encoding: 'utf-8',
    }).stdout.trim();
    fs.rmSync(path.join(cwd, '.git', 'objects', sha.slice(0, 2), sha.slice(2)));
  }
  return { cwd };
};

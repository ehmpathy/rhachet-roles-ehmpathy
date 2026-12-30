import { spawnSync } from 'child_process';
import * as fs from 'fs';
import { ConstraintError } from 'helpful-errors';
import * as os from 'os';
import * as path from 'path';
import { genTempDir, given, then, when } from 'test-fns';

const operationsPath = path.join(__dirname, 'keyrack.operations.sh');

/**
 * .what = integration test of the ambient spot against the REAL `gh` cli
 * .why = the walk reads `gh auth token`; a stub proves how the walk sorts an
 *        answer, only the real cli proves the refusal shape the walk depends on
 *
 * .real = the real `gh` binary, never a stub, run on an EMPTY gh config dir:
 *         no credential is read, and no network is touched
 */
describe('keyrack.operations.sh :: the ambient spot against the real gh', () => {
  const ghVersion = spawnSync('gh', ['--version'], { encoding: 'utf-8' });
  if (ghVersion.status !== 0)
    throw new ConstraintError('the real gh cli is not on the PATH', {
      hint: 'install the gh cli: https://cli.github.com',
    });

  given('[case1] the real gh with an empty config dir (no login)', () => {
    when('[t0] the ambient spot is walked on an ehmpath box', () => {
      then('the spot misses and says gh has no login', () => {
        const tempDir = genTempDir({
          slug: 'keyrack-walk-real-test',
          git: true,
        });
        const gitEnv = {
          ...process.env,
          GIT_CONFIG_GLOBAL: '/dev/null',
          GIT_CONFIG_NOSYSTEM: '1',
        };
        spawnSync('git', ['config', 'user.email', 'seaturtle@ehmpath.com'], {
          cwd: tempDir,
          env: gitEnv,
        });
        fs.mkdirSync(path.join(tempDir, '.out'), { recursive: true });
        const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-empty-'));
        const env: NodeJS.ProcessEnv = {
          ...gitEnv,
          NODE_ENV: 'production',
          EHMPATH_GH_STUB: '',
          GH_CONFIG_DIR: emptyDir,
        };
        delete env.GH_TOKEN;
        delete env.GITHUB_TOKEN;
        const result = spawnSync(
          'bash',
          [
            '-c',
            `source "${operationsPath}"; fetch_github_token_ambient miss_file=.out/miss > .out/token`,
          ],
          { cwd: tempDir, encoding: 'utf-8', env },
        );
        const read = (name: string): string => {
          const file = path.join(tempDir, '.out', name);
          return fs.existsSync(file)
            ? fs.readFileSync(file, 'utf-8').trim()
            : '';
        };
        expect(result.status).not.toBe(0);
        expect(read('token')).toBe('');
        expect(read('miss')).toBe('ehmpath email, but gh has no login');
      });
    });
  });
});

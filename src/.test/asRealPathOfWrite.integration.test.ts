import fs from 'node:fs';
import path from 'node:path';

import { genTempDir, getError, given, then, when } from 'test-fns';

import { asRealPathOfWrite } from './asRealPathOfWrite';

describe('asRealPathOfWrite', () => {
  given('[case1] a temp dir with a file, a link, a link to an absent target, and a loop', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'real-path-of-write' }));
    const file = path.join(tempDir, 'reef.txt');
    const linkToFile = path.join(tempDir, 'to-reef');
    const linkToAbsent = path.join(tempDir, 'to-absent');
    const linkRelative = path.join(tempDir, 'to-absent-relative');
    const loopA = path.join(tempDir, 'loop-a');
    const loopB = path.join(tempDir, 'loop-b');
    beforeAll(() => {
      fs.writeFileSync(file, 'wave');
      fs.symlinkSync(file, linkToFile);
      fs.symlinkSync('/nonexistent/turtle/settings.json', linkToAbsent);
      fs.symlinkSync('swell/notes.txt', linkRelative);
      fs.symlinkSync(loopB, loopA);
      fs.symlinkSync(loopA, loopB);
    });

    when('[t0] the path exists', () => {
      then('it is the real path', () => {
        expect(asRealPathOfWrite({ path: file })).toEqual(file);
      });
    });

    when('[t1] the path is a link to a file', () => {
      then('it is the real path of the file', () => {
        expect(asRealPathOfWrite({ path: linkToFile })).toEqual(file);
      });
    });

    when('[t2] the path is absent, in a dir that exists', () => {
      then('it is the real dir plus the name', () => {
        expect(asRealPathOfWrite({ path: path.join(tempDir, 'new.txt') })).toEqual(
          path.join(tempDir, 'new.txt'),
        );
      });
    });

    when('[t3] the path is absent, in dirs that are absent', () => {
      then('it is the real ancestor plus the rest', () => {
        expect(
          asRealPathOfWrite({ path: path.join(tempDir, 'a', 'b', 'c.txt') }),
        ).toEqual(path.join(tempDir, 'a', 'b', 'c.txt'));
      });
    });

    when('[t4] the path is a link to an absent target', () => {
      then('it follows the link to where the write would land', () => {
        expect(asRealPathOfWrite({ path: linkToAbsent })).toEqual(
          '/nonexistent/turtle/settings.json',
        );
      });
    });

    when('[t5] the path is a link to an absent target, by a relative target', () => {
      then('it reads the target against the dir of the link', () => {
        expect(asRealPathOfWrite({ path: linkRelative })).toEqual(
          path.join(tempDir, 'swell', 'notes.txt'),
        );
      });
    });

    when('[t6] the path is a relative path', () => {
      then('it is read against the cwd', () => {
        const relative = path.relative(process.cwd(), file);
        expect(asRealPathOfWrite({ path: relative })).toEqual(file);
      });
    });

    when('[t7] the path is a loop of links that exist', () => {
      then('the os error surfaces, never read as an absent path', () => {
        const error = getError(() => asRealPathOfWrite({ path: loopA }));
        expect(error.message).toContain('ELOOP');
      });
    });

    when('[t8] the path is a chain of links to an absent target, within the os limit', () => {
      then('it follows each link to the absent target', () => {
        // chain-0 -> chain-1 -> ... -> chain-9 -> absent
        const length = 10;
        Array.from({ length }, (_, at) =>
          fs.symlinkSync(
            at === length - 1
              ? path.join(tempDir, 'chain-absent')
              : path.join(tempDir, `chain-${at + 1}`),
            path.join(tempDir, `chain-${at}`),
          ),
        );
        expect(
          asRealPathOfWrite({ path: path.join(tempDir, 'chain-0') }),
        ).toEqual(path.join(tempDir, 'chain-absent'));
      });
    });

    when('[t10] the path goes up with `..` after a link to a dir', () => {
      then('the `..` goes up from the dir the link leads to, as the os does', () => {
        const dirOfLink = path.join(tempDir, 'dir-of-link');
        const dirReal = path.join(tempDir, 'dir-real', 'inner');
        fs.mkdirSync(dirReal, { recursive: true });
        fs.symlinkSync(dirReal, dirOfLink);
        expect(
          asRealPathOfWrite({ path: `${dirOfLink}/../peer.txt` }),
        ).toEqual(path.join(tempDir, 'dir-real', 'peer.txt'));
      });
    });

    when('[t9] the path is bad, so the error is no absent path', () => {
      then('the error surfaces, never read as an absent path', () => {
        const error = getError(() =>
          asRealPathOfWrite({ path: `${tempDir}/bad\0name` }),
        );
        expect(error.message).toContain('null bytes');
      });
    });
  });
});

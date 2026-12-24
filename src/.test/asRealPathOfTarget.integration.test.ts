import fs from 'node:fs';
import path from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

import { asRealPathOfTarget } from './asRealPathOfTarget';

describe('asRealPathOfTarget', () => {
  given('[case1] a temp dir with a dir that is reached by a link', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'real-path-of-target' }));
    const realDir = path.join(tempDir, 'real');
    const linkDir = path.join(tempDir, 'via-link');
    beforeAll(() => {
      fs.mkdirSync(realDir);
      fs.symlinkSync(realDir, linkDir);
    });

    when('[t0] the target is absolute', () => {
      then('it is the real path of the target, whatever the link', () => {
        expect(
          asRealPathOfTarget({
            target: path.join(realDir, 'settings.json'),
            link: path.join(tempDir, 'somewhere', 'link'),
          }),
        ).toEqual(path.join(realDir, 'settings.json'));
      });
    });

    when('[t1] the target is relative, and the link sits in a dir reached by a link', () => {
      then('it is read against the real dir of the link, never the cwd', () => {
        expect(
          asRealPathOfTarget({
            target: 'settings.json',
            link: path.join(linkDir, 'link'),
          }),
        ).toEqual(path.join(realDir, 'settings.json'));
      });
    });

    when('[t2] the target is relative and climbs out of the link dir', () => {
      then('it lands beside the link dir', () => {
        expect(
          asRealPathOfTarget({
            target: '../outside.json',
            link: path.join(realDir, 'link'),
          }),
        ).toEqual(path.join(tempDir, 'outside.json'));
      });
    });
  });
});

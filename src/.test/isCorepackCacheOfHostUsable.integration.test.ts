import fs from 'node:fs';
import path from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

import { isCorepackCacheOfHostUsable } from './isCorepackCacheOfHostUsable';

describe('isCorepackCacheOfHostUsable', () => {
  given('[case1] a host cache on disk, and one that is absent', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'corepack-usable' }));
    const cache = path.join(tempDir, 'corepack');
    const absent = path.join(tempDir, 'absent');
    beforeAll(() => {
      fs.mkdirSync(cache);
    });

    when('[t0] the caller chose no corepack home, and the cache is on disk', () => {
      then('it is usable', () => {
        expect(isCorepackCacheOfHostUsable({ declared: null, cache })).toBe(
          true,
        );
      });
    });

    when('[t1] the caller chose a corepack home', () => {
      then('it is not usable: the choice is kept', () => {
        expect(
          isCorepackCacheOfHostUsable({ declared: '/nonexistent/own', cache }),
        ).toBe(false);
      });
    });

    when('[t2] the cache is absent', () => {
      then('it is not usable', () => {
        expect(
          isCorepackCacheOfHostUsable({ declared: null, cache: absent }),
        ).toBe(false);
      });
    });
  });
});

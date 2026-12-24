import { given, then, when } from 'test-fns';

import { withHomeOfHost } from './withHomeOfHost';

describe('withHomeOfHost', () => {
  const homeBefore = process.env.HOME;
  const hostBefore = process.env.TEST_HOME_OF_HOST;

  // .note = deliberate mutation: the work under test reads process.env, so each test sets and restores it
  afterEach(() => {
    if (homeBefore === undefined) delete process.env.HOME;
    if (homeBefore !== undefined) process.env.HOME = homeBefore;
    if (hostBefore === undefined) delete process.env.TEST_HOME_OF_HOST;
    if (hostBefore !== undefined) process.env.TEST_HOME_OF_HOST = hostBefore;
  });

  given('[case1] a run whose HOME is pinned, and a host HOME saved', () => {
    beforeEach(() => {
      process.env.HOME = '/nonexistent/pin';
      process.env.TEST_HOME_OF_HOST = '/nonexistent/host';
    });

    when('[t0] work reads HOME', () => {
      then('it sees the host HOME, and the pin is back after', async () => {
        const seen = await withHomeOfHost({
          work: async () => process.env.HOME,
        });
        expect(seen).toEqual('/nonexistent/host');
        expect(process.env.HOME).toEqual('/nonexistent/pin');
      });
    });

    when('[t1] the work throws', () => {
      then('the pin is back, and the error surfaces', async () => {
        await expect(
          withHomeOfHost({
            work: async () => {
              throw new Error('reef closed');
            },
          }),
        ).rejects.toThrow('reef closed');
        expect(process.env.HOME).toEqual('/nonexistent/pin');
      });
    });
  });

  given('[case2] a run with no pin made', () => {
    beforeEach(() => {
      process.env.HOME = '/nonexistent/plain';
      delete process.env.TEST_HOME_OF_HOST;
    });

    when('[t0] work reads HOME', () => {
      then('HOME is untouched', async () => {
        const seen = await withHomeOfHost({ work: () => process.env.HOME });
        expect(seen).toEqual('/nonexistent/plain');
      });
    });
  });

  given('[case3] a run whose HOME is unset, and a host HOME saved', () => {
    beforeEach(() => {
      delete process.env.HOME;
      process.env.TEST_HOME_OF_HOST = '/nonexistent/host';
    });

    when('[t0] work reads HOME', () => {
      then('it sees the host HOME, and HOME is unset again after', async () => {
        const seen = await withHomeOfHost({
          work: async () => process.env.HOME,
        });
        expect(seen).toEqual('/nonexistent/host');
        expect(process.env.HOME).toBeUndefined();
      });
    });
  });

  given('[case4] a host that had no HOME, so none was saved', () => {
    beforeEach(() => {
      process.env.HOME = '/nonexistent/pin';
      process.env.TEST_HOME_OF_HOST = '';
    });

    when('[t0] work reads HOME', () => {
      then('HOME is untouched: an empty host HOME is no host HOME', async () => {
        const seen = await withHomeOfHost({ work: () => process.env.HOME });
        expect(seen).toEqual('/nonexistent/pin');
      });
    });
  });
});

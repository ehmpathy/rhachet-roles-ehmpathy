import fs from 'node:fs';
import path from 'node:path';

import { genTempDir, given, then, when } from 'test-fns';

import { isExecutableFile } from './isExecutableFile';

describe('isExecutableFile', () => {
  given('[case1] a temp dir with a tool, a settings file, and a dir', () => {
    const tempDir = fs.realpathSync(genTempDir({ slug: 'is-executable-file' }));
    const tool = path.join(tempDir, 'tool');
    const settings = path.join(tempDir, 'settings.json');
    const dir = path.join(tempDir, 'claude');
    const toolLink = path.join(tempDir, 'tool-link');
    beforeAll(() => {
      fs.writeFileSync(tool, '#!/bin/sh\n');
      fs.chmodSync(tool, 0o755);
      fs.writeFileSync(settings, '{}\n');
      fs.chmodSync(settings, 0o644);
      fs.mkdirSync(dir);
      fs.symlinkSync(tool, toolLink);
    });

    when('[t0] each path is read', () => {
      then('a regular file with an execute bit is executable', () => {
        expect(isExecutableFile({ real: tool })).toBe(true);
      });

      then('a regular file with no execute bit is not', () => {
        expect(isExecutableFile({ real: settings })).toBe(false);
      });

      then('a dir is not, though it has an execute bit', () => {
        expect(isExecutableFile({ real: dir })).toBe(false);
      });

      then('an absent path is not', () => {
        expect(isExecutableFile({ real: path.join(tempDir, 'absent') })).toBe(
          false,
        );
      });

      then('a link to a tool reads as the tool', () => {
        expect(isExecutableFile({ real: toolLink })).toBe(true);
      });
    });
  });
});

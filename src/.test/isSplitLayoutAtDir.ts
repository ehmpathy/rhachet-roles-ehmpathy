import { existsSync, lstatSync } from 'fs';
import * as path from 'path';

/**
 * .what = whether one `.claude/` dir is on the split layout
 * .why = on the split layout `settings.json` links to the home defaults and is never the
 *        repo's file. the rule: either split-layout file present — `settings.of.repo.json`, or
 *        the `settings.of.grove.json` entry — means split; the old layout has neither
 * .note = the twin of `is_split_layout_dir` in the mechanic's
 *         `inits/claude.hooks/permissions.layers.operations.sh`, and it takes the same argument:
 *         the `.claude` dir itself, whatever its name. `isSplitLayoutAtDir.integration.test.ts`
 *         runs both over one fixture set, so a drift in either goes red
 * .note = the grove entry is a link to an absolute home path, which dangles on a ci host;
 *         lstat sees the entry itself, where existsSync would follow it and miss
 */
export const isSplitLayoutAtDir = (input: { claudeDir: string }): boolean =>
  existsSync(path.join(input.claudeDir, 'settings.of.repo.json')) ||
  lstatSync(path.join(input.claudeDir, 'settings.of.grove.json'), {
    throwIfNoEntry: false,
  }) !== undefined;

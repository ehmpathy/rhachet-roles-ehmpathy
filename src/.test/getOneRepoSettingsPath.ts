import * as path from 'path';

import { isSplitLayoutAtDir } from './isSplitLayoutAtDir';

/**
 * .what = the path of the settings file that has a repo's own allowlist and hooks
 * .why = rhachet >= 1.49.2 splits `.claude/` into layers: the repo's generated settings live in
 *        `settings.of.repo.json`, and `settings.json` becomes a link to the home defaults (a link
 *        with no target where no home file exists, e.g. ci). the old layout keeps one real
 *        `settings.json`.
 * .note = the layout rule is `isSplitLayoutAtDir`, the twin of the rule
 *         `permissions.layers.operations.sh` reads: either split-layout file means split. a split
 *         dir that lost its `settings.of.repo.json` still names that path, so a caller's read
 *         fails loud rather than fall back to the home defaults
 */
export const getOneRepoSettingsPath = (input: { claudeDir: string }): string =>
  isSplitLayoutAtDir({ dir: path.dirname(input.claudeDir) })
    ? path.join(input.claudeDir, 'settings.of.repo.json')
    : path.join(input.claudeDir, 'settings.json');

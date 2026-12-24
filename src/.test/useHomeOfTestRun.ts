import { join } from 'node:path';

import { genHomeForTestRun } from './genHomeForTestRun';
import { getOnePathOfCorepackCache } from './getOnePathOfCorepackCache';
import { isCorepackCacheOfHostUsable } from './isCorepackCacheOfHostUsable';

// the env vars that name a config dir apart from HOME: claude, xdg (git global config), and gh
const NAMES_OF_CONFIG_DIR_ENV = [
  'CLAUDE_CONFIG_DIR',
  'XDG_CONFIG_HOME',
  'GH_CONFIG_DIR',
];

/**
 * .what = point HOME at a fresh temp dir for the whole run, and save the host HOME
 * .why = a test that spawns a skill writes `$HOME/...` through the env the spawn inherits.
 *        the pin must sit in the real env before jest forks its workers, so a jest config file
 *        calls this at load, beside its `TZ` line. a setup file is too late: each test file
 *        gets a copy of `process.env`, and a spawn that omits `env` reads the real one
 * .note = the host HOME is saved in TEST_HOME_OF_HOST for the globalSetup work that must read
 *         the host's keyrack (see withHomeOfHost). it may differ from the passwd home. a host with
 *         no HOME saves none
 * .note = the host's `.npmrc` is never pointed at: it can contain a token. a test reads the fixture
 *         home's own config (none), which is enough for the public registry
 * .note = deliberate mutation: the pin is process-wide on purpose, since every worker and every
 *         spawn must inherit it. a jest config loads once per process, and a second call in one
 *         process moves the pin to a fresh dir, never the host HOME
 */
export const useHomeOfTestRun = (): void => {
  // save the host HOME once, so a second load of the config never saves the pin as the host
  if (process.env.HOME) process.env.TEST_HOME_OF_HOST ??= process.env.HOME;

  // keep the host's corepack cache readable: a fresh HOME has none
  const homeOfHost = process.env.TEST_HOME_OF_HOST;
  const corepackOfHost = homeOfHost
    ? getOnePathOfCorepackCache({ home: homeOfHost })
    : null;
  if (
    corepackOfHost !== null &&
    isCorepackCacheOfHostUsable({
      declared: process.env.COREPACK_HOME ?? null,
      cache: corepackOfHost,
    })
  )
    process.env.COREPACK_HOME = corepackOfHost;

  // pin HOME for every spawn and every worker
  const home = genHomeForTestRun();
  process.env.HOME = home;

  // a config dir the env names would still lead a spawn to the real one: point each into the pin
  NAMES_OF_CONFIG_DIR_ENV.filter((name) => process.env[name]).forEach(
    (name) => {
      process.env[name] = join(home, `.${name.toLowerCase()}`);
    },
  );
};

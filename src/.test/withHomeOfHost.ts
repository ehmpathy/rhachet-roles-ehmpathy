/**
 * .what = run work under the host HOME, then re-pin the run's HOME
 * .why = the globalSetup work (keyrack source, the db wake) reads the host's own credentials,
 *        and runs in the main process after the config pinned HOME. it must see the host HOME,
 *        while every worker and every spawn a test makes keeps the pin
 * .note = deliberate mutation: HOME is process-wide, and the swap spans an await. it is safe where
 *         the work is the only task in the main process, as globalSetup is: jest forks no worker
 *         until it ends. a caller that runs other tasks beside it must not use this
 */
export const withHomeOfHost = async <T>(input: {
  work: () => Promise<T> | T;
}): Promise<T> => {
  const homeOfHost = process.env.TEST_HOME_OF_HOST;

  // no pin was made, or the host had no HOME, so HOME is as it was
  if (!homeOfHost) return input.work();

  // run the work under the host HOME, and always put the pin back
  const homeOfRun = process.env.HOME;
  process.env.HOME = homeOfHost;
  try {
    return await input.work();
  } finally {
    if (homeOfRun === undefined) delete process.env.HOME;
    if (homeOfRun !== undefined) process.env.HOME = homeOfRun;
  }
};

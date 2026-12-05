/**
 * .what = the first line of an install's output that shows the registry was unreachable, or null
 * .why = an outage is not a manifest defect; it must red as a malfunction (exit 1), so no
 *        maintainer chases the manifest for a network fault. the line is the `cause` it names
 */
export const getOneRegistryFaultLine = (input: {
  output: string;
}): string | null =>
  input.output
    .split('\n')
    .find((line) =>
      /ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ERR_PNPM_META_FETCH_FAIL|ERR_SOCKET_TIMEOUT/.test(
        line,
      ),
    )
    ?.trim() ?? null;

# F9 — the acceptance proof keeps its red as a case against the published 1.46.0

## .the fork

the wish asks for a test that is red before the fix and green after. the acceptance suite's global setup strictly requires `OPENROUTER_API_KEY` and `EHMPATHY_SEATURTLE_GITHUB_TOKEN` in the `ehmpath` test keyrack; on this host both are absent, so the suite cannot run here, and a local revert-and-rerun cannot show the red.

- **a one-time red, by hand** — revert the manifest, run in ci once, restore; the evidence lives in a log
- **a permanent red case** — `[case2]` installs the published 1.46.0 (immutable) and asserts `Cannot find module 'rhachet-brains-openrouter'` on every run

## .taken, why

the permanent case. it proves on every ci run that the assertions of `[case1]` catch the exact defect, not pass for any reason; a log of a one-time red rots. the offline clamp carries its own revert-proof (red without the fix, green with it), shown in the execution yield.

## .rework

clean — one `given` block.

## .confidence — 80%, why not higher

the case costs one more registry install per run (~30s), and it depends on the registry still holding 1.46.0, which a deprecation would not remove but an unpublish would.

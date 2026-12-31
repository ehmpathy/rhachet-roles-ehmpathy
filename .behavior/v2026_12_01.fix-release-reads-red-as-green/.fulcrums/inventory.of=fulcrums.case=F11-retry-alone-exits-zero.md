# F11 — `--retry` alone exits 0, even when no rerun landed

- **the fork**: `git.release --retry` over a red pr exits 0, as it did before this route; or a non-zero exit when gh refused a rerun, or when no rerun landed at all (behavior-intent r10 point 4, i007)
- **taken**: keep exit 0, and make the render true
  - `--retry` is an act, not a watch: its exit says the retry ran, and the crew learns the outcome from a separate `--watch`, as the code's own comment at `git.release.sh` says; `--retry --watch` already exits on the outcome
  - the vision keeps retry's contract unchanged; a new exit code is a contract change for every caller that automates `--retry`
  - the lie the reviewer named is fixed in the render: the `use --watch to monitor rerun progress` hint now shows only when a rerun landed; when none did, the tree says `no rerun landed; each red check above says why`, beside the errors hint, and each refused check says `rerun refused by gh`
  - clamps: p9 case7 (all rerun, monitor hint), case8 (one run refused, monitor hint), case9 (every run refused, no-rerun hint), case10 (a commit status with no run, no-rerun hint); each pins exit 0
- **rework**: clean — one exit branch on `RERUN_LANDED_COUNT` in `git.release.sh`, and the four p9 exit asserts
- **confidence**: 70%. the residual: a caller that runs `--retry` alone and reads its exit as "reruns are under way" is misled when none landed; whether retry should exit 2 then is a commander call
- **where**: `git.release.sh` (`show_failed_checks`, the tag rerun loop, the retry exit); `git.release._.emit_transport_status.sh` (the retry hint)
- **verdict**: open

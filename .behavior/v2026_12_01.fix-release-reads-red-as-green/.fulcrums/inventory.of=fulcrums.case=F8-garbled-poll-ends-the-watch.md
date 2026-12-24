# F8 — one unread poll ends the watch at once; no re-read of a garbled exit-0 value

- **the fork**: an exit-0 value that is no pr status ends `--watch` with a MalfunctionError at once; or the watch re-reads one or two times first, then fails loud (r10 nitpick.4, i004)
- **taken**: end at once
  - a transient gh fault (rate limit, 5xx, network) already gets its retry, in `_gh_with_retry`, before any value reaches the guard
  - an exit-0 value that does not parse is not a blip: gh answered, and its answer was not a pr status. the likeliest cause is a gh build that prints a new shape (vision case=3), which a re-read would print again
  - fulcrum F1 settled that an unread status is a malfunction, exit 1; a silent re-read would hide each occurrence of the very defect this wish exists to surface
- **rework**: clean — a bounded re-read is a loop of one or two around `get_pr_status` in the watch poll, plus a clamp that one garbled poll then a valid one reads the valid one
- **confidence**: 75%. the residual is the cost: a long watch lost to a one-time garble; if that shows up in practice, the re-read is cheap to add
- **where**: `git.release._.emit_transport_watch.sh` (the pr poll); p9 case5
- **verdict**: open

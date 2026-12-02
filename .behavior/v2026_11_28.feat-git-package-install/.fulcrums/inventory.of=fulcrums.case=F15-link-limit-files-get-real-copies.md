# F15 — a file at the link limit gets a real copy in the rehearse

- **fork**: (a) on any `cp -al` fault, refuse the rehearse · (b) give each file at the link limit (EMLINK) a real copy, refuse on any other cp fault · (c) copy the whole tree for real
- **taken**: (b). pnpm's store hardlinks one file into every project, so popular files on a shared machine sit at ext4's link limit; a real rehearse of this tree hit it on thousands of files. (a) makes rehearse unusable on any long-lived machine; (c) costs a full node_modules of disk per rehearse
- **how**: cp's own error lines name both paths (`cannot create hard link '<copy>' to '<real>': Too many links`); each gets `cp -p`. any line in another shape is a `💥 MalfunctionError` before pnpm runs, and the copy is cleared
- **evidence**: the real rehearse failed raw before this; after it, the same rehearse passed with the real tree untouched. clamp `[case25]` goes red with the repair disabled, green with it
- **rework**: clean. one transformer, `repair_link_limit_files`
- **confidence**: 85%. cp's message text is GNU coreutils'; a locale or a cp that words it otherwise falls to the loud malfunction, never a silent pass
- **where**: `git.package.install.sh` · `gen_rehearse_copy`, `repair_link_limit_files`

# F20 — as-human refuses only where the gh login acts

- **fork**: bhuild#712 makes `--auth as-human` refuse on a box whose git email is ehmpath. `git.commit.set` takes `--auth` but acts under a gh login only with `--push`. refuse as-human on every set call, or only where the gh login acts?
  - (a) refuse on every set call with `--auth as-human`
  - (b) refuse where the gh login acts: push, every pull verb, and set with `--push`
- **taken**: (b)
  - the bar guards one act: a robot box that opens a pr or writes a comment under a person's name. a set with no `--push` makes no gh call, so no such act happens
  - (a) would refuse a pure local commit over a flag that does naught there
- **rework**: clean; the guard sits in one `if` in `git.commit.set.sh`
- **confidence**: 75%, since #712 has no commit-only verb to compare against
- **where**: `git.commit.set.sh` (the as-human + `--push` guard); `git.commit.push.sh` and `set_comment_auth` (refuse always)
- **verdict**: open

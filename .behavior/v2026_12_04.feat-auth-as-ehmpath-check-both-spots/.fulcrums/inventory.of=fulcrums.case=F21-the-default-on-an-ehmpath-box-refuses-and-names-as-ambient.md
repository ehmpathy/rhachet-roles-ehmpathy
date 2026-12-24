# F21 — the default, on an ehmpath box, refuses and names as-ambient

- **fork**: the default is coalesce(as-ehmpath, as-human). on a box whose git email is ehmpath, as-human refuses. when as-ehmpath misses there, should the default fall to as-ambient, or refuse?
  - (a) fall to as-ambient: the gh login acts, whoever it is
  - (b) refuse, and name `--auth as-ambient` as the on-purpose path
- **taken**: (b)
  - as-ambient exists so that a gh-login act under any identity is a choice a caller makes by name. a silent fall to it would undo that choice
  - the miss names both spots that failed, then the keyrack fix and the as-ambient retry
- **rework**: clean; one branch in `git.commit.push.sh` and one in `set_comment_auth`
- **confidence**: 80%
- **where**: `get_gh_login_auth_for_box`, its two callers
- **verdict**: open

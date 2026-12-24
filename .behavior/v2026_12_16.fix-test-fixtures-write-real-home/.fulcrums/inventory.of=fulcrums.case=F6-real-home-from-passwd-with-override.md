# F6 — real HOME comes from passwd, with one env override as the clamp seam

- fork: (a) real HOME = `$HOME` at setup start · (b) real HOME = `os.userInfo().homedir`, overridable by one env var for the clamp
- taken: (b). `$HOME` can already be a temp dir when a suite nests jest or a parent pins it; passwd names the dir a human loses. the override lets the clamp stand in a sentinel without a touch of the real HOME
- caveat: the sentinel sits under `/tmp`, a root, and the root check runs first; so the override must also narrow the roots to the clamp child's own work dir, else the sentinel is admitted. one seam, two values
- rework: clean
- confidence: 88%
- where: the fence's real-HOME lookup
- verdict: open

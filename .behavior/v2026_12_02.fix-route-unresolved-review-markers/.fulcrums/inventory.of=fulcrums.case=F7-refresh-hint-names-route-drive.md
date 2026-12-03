# F7 — the refresh hint names `rhx route.drive`, not a stone

- **the fork**: the vision's gallery sample 5 ends `🥥 next stone: 3.0.address.review.markers`. `init` does not read route progress, so it cannot know which stone is next — a route refreshed before stone 2 passed resumes at stone 2, not `3.0`
- **taken**: `🥥 ride on: rhx route.drive`, with `passed stones stay passed; a new stone reopens the drive`. true in every case; `route.drive` names the real next stone
- **rework**: clean — one echo line in `init.sh` and one snapshot
- **confidence**: 90%. the alternative (read progress via a bhrain call) adds a dependency on a second bhrain output shape for one line of text
- **where**: `src/domain.roles/mechanic/skills/declapract.upgrade/init.sh`
- **verdict**: open

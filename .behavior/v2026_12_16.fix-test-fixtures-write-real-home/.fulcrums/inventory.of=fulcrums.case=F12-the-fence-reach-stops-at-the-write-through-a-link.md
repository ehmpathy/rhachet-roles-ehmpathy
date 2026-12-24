# F12 — the fence reach stops at the write through a link

- found in the 5.1 peer round: reviewers ask the fence to grade the source of a `rename`, to wrap `rm`, `rmdir`, and `unlink`, to route a refusal of a callback call to the callback, and to fail when an fs call is absent
- fork: (a) grade only the write through a link, as written · (b) grade the entry that a delete or a rename acts on, too
- taken: (a). a delete or a rename acts on the entry itself and never follows a link, so a fixture that removes or moves a link built in a temp dir is no write into its target. a real-path check on that entry follows the link and would refuse the removal of a link to the real HOME, which is the clean-up a fixture owes. the incident is a write through a link, and the fence guards that class. the `/dev` allowance did narrow to the devices a test writes to
- the callback form throws at the call, as node does for a bad arg. a call absent on this node is left unwrapped, since a fixture that cannot call it cannot write through it
- rework: clean — one list of names in `useFenceOfRealHome`
- confidence: 72%. no fixture in the repo deletes or moves a real HOME file, which I searched, but a future fixture might
- where: `src/.test/useFenceOfRealHome.ts`
- verdict: open

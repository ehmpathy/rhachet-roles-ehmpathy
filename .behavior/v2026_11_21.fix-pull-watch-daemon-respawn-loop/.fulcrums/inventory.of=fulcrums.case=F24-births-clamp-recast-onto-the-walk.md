# F24 — the births clamp is recast onto the walk at a root, not kept on the old read

## .the fork

`token.births` pinned the process births of the watch's own keyrack read. that read is gone; the walk's births belong to `git.commit`. keep a births count on the walk, or recast the file to what the watch owns.

## .taken, and why

recast to `token.root`: the walk at a root grants, reads locked, or fails loud. the clamp the wish names — one token read per daemon life, never per poll — stays in `token [case1]`, which counts walks across ticks.

## .rework

clean: one test file.

## .confidence

85%. the residue: a births regression inside the walk would show in `git.commit`'s suites, not here.

## .where

`git.pull.watch.token.root.integration.test.ts`, `git.pull.watch.token.integration.test.ts`

## .verdict

open

# curate log

## 2026-12-05 - e8fc410

reviewed: badacfe..e8fc410 (268 commits, ~3 months; first run). e8fc410 had already moved private memory into the repo.

- companions: revise-claude-md ran (2 additions approved); claude-md-improver ran (2 additions approved); dream not listed, skipped
- memories: none left to review - MEMORY.md is an empty index, everything was promoted in e8fc410
- repo docs: docs/ui-redesign-plan.md - status header (all steps done; 12b view transitions and step 4's AsyncBoundary since undone); prettier fixed its existing table padding, which had been failing `format:check`
- repo docs: CLAUDE.md - redesign-plan line updated; update-check note (bun outdated misses the RC pins); sign-in rule; pre-commit check command; src layout section
- verified: every path in CLAUDE.md and docs/known-pitfalls.md exists; the migration plan's blocker list matches npm (router rc.12, query rc.6, solid-virtual 3.13.59 still peers Solid 1, typescript-eslint 8.74 peers TS <6.1)
- README skills section (at the user's request): moved to `bunx skills install` + `bunx skills sync --exclude ...`. The skills CLI 1.10.1 renamed the experimental_ commands, and `install` now restores the npm-shipped skills too, without an exclude. Checked that install followed by the excluded sync ends with the lock unchanged.
- skills-lock.json: refreshed - it still recorded the Solid 2.0.1 skills; now 2.0.4, server-components excluded
- for the user: nothing

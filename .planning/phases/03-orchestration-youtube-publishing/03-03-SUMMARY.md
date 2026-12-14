---
phase: 03-orchestration-youtube-publishing
plan: 03
subsystem: state-persistence
tags: [state-branch, git, persistence, cas]
requires: [03-01]
provides:
  - "withState compare-and-swap writer with path allowlist and secret guard"
  - "readOpsState/writeOpsState"
  - "makePersist, setOutput, appendSummary"
  - "state-init seed command; live orphan `state` branch on origin"
  - "daily --state-push"
  - "secret-scan.sh --tree mode"
affects: [03-04, 03-05, 03-06, 03-07]
key-files:
  created:
    - packages/state/src/stateBranch.ts
    - packages/state/src/opsState.ts
    - packages/state/test/stateBranch.test.ts
    - apps/pipeline/src/ops/persist.ts
    - apps/pipeline/src/ops/ghOutput.ts
    - apps/pipeline/src/commands/state-init.ts
    - apps/pipeline/test/stateInit.test.ts
  modified:
    - packages/state/src/index.ts
    - apps/pipeline/src/commands/daily.ts
    - .gitignore
    - scripts/secret-scan.sh
key-decisions:
  - "withState refuses to run unless the state dir is the root of its own git checkout (rev-parse --git-dir == .git), so reset --hard/clean can never hit an enclosing repo"
  - "Parked topics use failedAttempts=3 plus lastFailure (no schema change)"
requirements-completed: [OPS-02]
duration: ~30 min
completed: 2026-12-14
---

# Phase 3 Plan 03: State branch persistence Summary

Run state now lives on a public orphan `state` branch (origin, commit 83c35d3) written through a race-safe, secret- and media-guarded compare-and-swap helper, and `daily --state-push` uses it.

## What was built
- `withState`: per attempt fetch, `reset --hard origin/state`, `clean -fdq`, mutate, `add -A`, allowlist check (topics/history/ops/.gitignore/README/runs+ledger gitkeep/runs/DATE/manifest.json/ledger/DATE.json), staged-content secret scan (env secrets of length >= 8; message never echoes the value), commit as github-actions[bot], `push HEAD:state`. Max 5 attempts with injected-sleep backoff, never force-pushes. Throws `StatePushError`.
- `opsState.ts`, `makePersist`, `ghOutput.ts` (newline-rejecting `setOutput`, redacting `appendSummary`).
- `state-init` command and `buildStateSeed`: parks `talk-to-pets-like-people`, `pushing-your-chair-in`, `never-post-photos` (D-08); all other topics byte-identical.
- `daily`: `--state-push`, GitHub outputs (`cleared`, `cleared_dir`, `usable_topics`, `exit_name`, `slug`), `artifactName` `daily-<date>` when cleared, job summary table.
- `.gitignore` `/state/`; `secret-scan.sh` gained `hc-ping` pattern and `--tree <dir>` mode (secrets plus media).

## Commits
- Task 1: feat(03-03) compare-and-swap state branch writer and ops.json accessors
- Task 2: feat(03-03) state-init seed with D-08 parking, makePersist, GH output helpers, daily --state-push
- Task 3: chore(03-03) ignore /state/ on main and add secret-scan --tree mode
- (hashes in `git log`; the SUMMARY commit follows)

## Verification
- Full suite: 51 files, 557 passed, 1 skipped.
- stateBranch tests (8) cover create, lost-race re-apply with no lost update, no-op, non-allowlisted path, secret refusal, 5-attempt bound with 4 sleeps and no force flags, allowlist, ops round-trip.
- Remote: `refs/heads/state` = 83c35d352d59; tree is `.gitignore README.md history.json ledger/.gitkeep ops.json runs/.gitkeep topics.json`; 0 media files. `secret-scan.sh --tree` on the seed passes; with an `.mp4` it fails; default scan passes.

## Deviations from Plan
- [Rule 3] The worktree base differed from the required base at start; reset to 20cdebb as instructed.
- [Rule 3] A test fixture for the HC_PING_URL redaction matched the new `hc-ping` scan pattern; the fixture string is now assembled from parts so `secret-scan.sh` stays green.
- The seed `.gitignore` needed `git add -f` because of the global gitignore (seed commit done in a scratch dir, pushed only the `state` branch).
- Added a safety check in withState (own checkout root) beyond the plan.
- The plan's Task 3 verify command used the main checkout path; verification was run inside the worktree instead. Tests run without `GIT_BIN` (tests honour it when set; the sandbox shell rejected the env prefix).

## Known Stubs
None.

## Threat Flags
None beyond the plan's threat model (T-03-03-01..05 mitigated).

## Self-Check: PASSED
- Created files exist; three task commits present; remote `state` branch verified via ls-remote and gh api.

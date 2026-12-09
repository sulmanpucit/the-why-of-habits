# Phase 3: Orchestration & YouTube Publishing - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log keeps the alternatives that were considered.

**Date:** 2026-12-09
**Phase:** 03-orchestration-youtube-publishing
**Areas discussed:** Post time & upload settings, Bad-day behavior, Review gate & go-live, Alerts & dead-man's switch

---

## Post time & upload settings

| Question | Options | Selected |
|---|---|---|
| Post time | US evening via publishAt / Publish immediately / Europe-Portugal evening / You decide | US evening via publishAt ✓ |
| containsSyntheticMedia | Always true / False / True only on Brian days | Always true ✓ |
| Upload defaults | Education, not for kids, notify on / Notify off / People & Blogs | Education, not for kids, notify on ✓ |
| Public assertion | Separate verify run after release / Only check upload accepted | Separate verify run ✓ |

## Bad-day behavior

| Question | Options | Selected |
|---|---|---|
| Topic fails closed | Next topic, up to 3 / Up to 2 / Skip the day | Up to 3 ✓ |
| Upload-only failure | Retry publish job only, bounded / Alert and stop | Retry publish only ✓ |
| Backlog low warning | 14 / 7 / Only when empty | 14 ✓ |
| Known weak topics | Park now / Leave queued / Re-source in Phase 3 | Park now ✓ |

## Review gate & go-live

| Question | Options | Selected |
|---|---|---|
| Approval mechanism | GitHub Environment approval / Upload private, flip in Studio / Issue comment /approve | GitHub Environment ✓ |
| Late or never approval | Next free slot + 3-day expiry / Publish immediately / Skip day | Next free slot + 3-day expiry ✓ |
| Go-live ramp | 3 dry + gated week / 3 dry then hands-off / 5+ dry + gated week | 3 dry + gated week ✓ |
| Auto-trip gate | Manual only / Auto on rejected or failed upload | Manual only ✓ |

## Alerts & dead-man's switch

| Question | Options | Selected |
|---|---|---|
| Dead-man's switch | healthchecks.io / GitHub-only watchdog / Both | healthchecks.io ✓ |
| Alert route | GitHub issue + healthchecks.io fail ping / Issue only / Add phone push | Issue + hc fail ping ✓ |
| Token health | Check at run start, fail fast / Check at publish time | Run start ✓ |
| Success notifications | Problems only / Daily digest comment | Problems only ✓ |

## Claude's Discretion

- Cron minutes
- Job split
- Ledger and manifest schema
- State-branch mechanics
- Retry and backoff values
- Issue labels
- googleapis or raw fetch
- The approval-expiry mechanism

## Deferred Ideas

- Auto-trip the review gate (Phase 4)
- Re-source the weak topics (quick task)
- Daily digest
- Phone push

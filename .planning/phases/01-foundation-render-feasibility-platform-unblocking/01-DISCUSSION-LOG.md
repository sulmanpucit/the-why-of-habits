# Phase 1: Foundation, Render Feasibility & Platform Unblocking - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-12-01
**Phase:** 01-foundation-render-feasibility-platform-unblocking
**Areas discussed:** Brand look & captions, Voice, Repo & CI setup, Platform accounts

---

## Brand look & captions

| Question | Options | Selected |
|----------|---------|----------|
| Visual mood | Dark calm premium (rec) / Light playful / Bold high-energy / You decide | You decide |
| Caption style | 1–3 words, active word highlighted (rec) / Single word / Full-line karaoke | 1–3 words ✓ |
| Visuals | Animated icons + shapes (rec) / Kinetic type only / Custom SVG characters | Icons + shapes ✓ |
| Fonts | You decide (Google Fonts OFL) / Specific font | You decide |

## Voice

| Question | Options | Selected |
|----------|---------|----------|
| Default voice | US male Andrew (rec) / US female Ava / UK male Ryan / You decide | US female Ava ✓ |
| Pace | Slightly fast +5–10% (rec) / Natural / You decide | Slightly fast ✓ |
| edge-tts blocked on runner | Commit audio fixture (rec) / Pull Kokoro into Phase 1 | Pull Kokoro into Phase 1 ✓ |

## Repo & CI setup

| Question | Options | Selected |
|----------|---------|----------|
| Visibility | Public (rec) / Private | Public ✓ |
| Layout | pnpm monorepo (rec) / Single package / You decide | pnpm monorepo ✓ |
| Jobs | Two jobs + artifact (rec) / One job / You decide | Two jobs ✓ |
| Remote | Create in Phase 1 / I'll create it | Create in Phase 1 ✓ |

## Platform accounts

| Question | Options | Selected |
|----------|---------|----------|
| Accounts exist? | None / Some / All | None yet ✓ |
| Channel name | "Psychology Explained" / Decide later / Own name | "Psychology Explained" ✓ |
| Test video | Upload sample, verify, delete (rec) / Keep as first post / Throwaway channel | Upload, verify, delete ✓ |
| Region | US / UK / EU country / Not sure | EU country ✓ |

## Claude's Discretion
- Visual mood/palette, fonts, fixture script content, benchmark method, CI deps.

## Deferred Ideas
- Variation engine (Phase 2). Kokoro/Whisper stay in Phase 2 unless edge-tts is blocked on runners. TikTok rewards country fit is to be revisited before Phase 4.

---
phase: quick-261202-miv
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - packages/core/src/tokens.ts
  - packages/core/src/schemas.ts
  - packages/core/src/props.ts
  - packages/core/src/captionPages.ts
  - packages/core/src/callouts.ts
  - packages/core/src/index.ts
  - packages/core/test/captionPages.test.ts
  - packages/core/test/callouts.test.ts
  - packages/core/test/schemas.test.ts
  - packages/video/src/Captions.tsx
  - packages/video/src/callouts/CountUp.tsx
  - packages/video/src/callouts/LabelPill.tsx
  - packages/video/src/callouts/Callout.tsx
  - packages/video/src/Short.tsx
  - packages/video/src/scenes/HookTitle.tsx
  - fixtures/short45/script.json
  - .planning/STATE.md
  - .planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md
autonomous: true
requirements: [QUICK-261202-miv]

must_haves:
  truths:
    - "Captions render as a single line in the upper third (fully inside y 210..640, x 60..960), a few words (1-3) per page"
    - "Within a caption page, the currently spoken word is bold white and every other word is dim grey; no box/pill/stroke behind words, only a subtle text shadow"
    - "Caption paging stays on @remotion/captions createTikTokStyleCaptions and is deterministic (same input -> identical pages)"
    - "A scene with callout {kind:'count'} shows a gold (#FFD23F, BRAND.accent) number easing from 0 to the target, formatted like '73%' / '2,000'"
    - "A scene with callout {kind:'pill'} shows a dark translucent rounded pill with white text (optional icon) that springs in"
    - "Callouts sit in the middle third under the icon, never overlapping captions, hook title, or SAFE_ZONE"
    - "Existing fixtures (short45 without callouts in git history, short75) still parse and render; narration text and audio/words of short45 are byte-unchanged"
    - "Captions and callouts are overlay layers in Short.tsx independent of the scene background component (Phase 2 can swap IconScene for @remotion/three)"
  artifacts:
    - path: "packages/core/src/callouts.ts"
      provides: "formatCount pure formatter"
      exports: ["formatCount"]
    - path: "packages/core/src/schemas.ts"
      provides: "CalloutSchema + optional scene.callout in ScriptSchema and VideoPropsSchema"
      contains: "CalloutSchema"
    - path: "packages/video/src/callouts/CountUp.tsx"
      provides: "Gold count-up number component"
      exports: ["CountUp"]
    - path: "packages/video/src/callouts/LabelPill.tsx"
      provides: "Spring-in label pill component"
      exports: ["LabelPill"]
    - path: "packages/video/src/callouts/Callout.tsx"
      provides: "Dispatcher from Callout union to CountUp/LabelPill"
      exports: ["Callout"]
    - path: "out/short45.mp4"
      provides: "Re-rendered fixture with restyled captions + callouts"
  key_links:
    - from: "packages/core/src/props.ts"
      to: "scene.callout"
      via: "buildVideoProps passes callout through when defined"
      pattern: "callout"
    - from: "packages/video/src/Short.tsx"
      to: "packages/video/src/callouts/Callout.tsx"
      via: "per-scene <Sequence> overlay layer, separate from IconScene"
      pattern: "<Callout"
    - from: "packages/video/src/Captions.tsx"
      to: "CAPTION_BOX (upper third)"
      via: "tokens import"
      pattern: "CAPTION_BOX"
---

<objective>
Implement the owner-approved visual direction (PROJECT.md Key Decisions 2026-12-02; STATE.md todo 2026-12-02) for the overlay layers: upper-third single-line dim-to-bright captions, plus reusable gold count-up and label-pill callouts driven by an optional per-scene `callout` in the script schema. Add callouts to 2 short45 scenes without touching narration/audio, re-render, and verify.

Purpose: match the reference-reel look the owner approved, and build captions/callouts as background-independent overlays so Phase 2's @remotion/three clay scenes compose under them unchanged.
Output: restyled Captions, CountUp/LabelPill/Callout components, schema + props support, updated fixture, out/short45.mp4 and stills in out/stills/restyle/, SUMMARY, STATE row, pushed commits.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.planning/PROJECT.md
@packages/core/src/tokens.ts
@packages/core/src/schemas.ts
@packages/core/src/props.ts
@packages/core/src/captionPages.ts
@packages/core/test/captionPages.test.ts
@packages/core/test/schemas.test.ts
@packages/video/src/Captions.tsx
@packages/video/src/Short.tsx
@packages/video/src/scenes/IconScene.tsx
@packages/video/src/scenes/HookTitle.tsx
@packages/video/src/icons.ts
@fixtures/short45/script.json

## Env quirks for the executor (verbatim from orchestrator)

Node default 18 — prefix `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null &&`; plain `git add/commit/status` blocked → `/usr/bin/git`, `commit -F <msgfile>` (scratchpad /private/tmp/claude-501/-Applications-MAMP-htdocs-psychology-explained/0e83aa07-74f3-4ff5-866b-067fc458ed5e/scratchpad); CLI via `pnpm run pipeline <cmd>`; no new deps (all @remotion/* pinned exact 4.0.548); no fal/TTS calls; commit messages end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"; push to origin main at the end; add a row to STATE.md "Quick Tasks Completed" table and write 261202-miv-SUMMARY.md (status: complete).

## Layout decisions (planner discretion, 1080x1920, SAFE_ZONE top 210 / bottom 320 / left 60 / right 120 → usable x 60..960, y 210..1600)

Vertical bands (upper third ends at y=640, middle third 640..1280):
- Captions: CAPTION_BOX = { centerX: 510, centerY: 420, maxWidth: 840, top: 210, bottom: 640 } — one line, max 104px → block height ~110, so ~365..475.
- Icon: ICON_BOX.centerY moves 800 -> 960. Ring (radius 230) spans 730..1190; seeded IconScene shapes (dist <= 272 vertical, half-size <= 80, float 14) have a topmost edge of ~594, clear of the caption bottom (~475). Do not change IconScene shape math.
- Callout: CALLOUT_BOX = { centerX: 510, top: 1240, maxWidth: 840, maxHeight: 300 } → bottom 1540 < 1600. Lowest seeded shape bottom edge with centerY 960 is ~960+272+80+14 = 1326, which may overlap a callout visually; acceptable because shapes are decorative background (opacity 0.85) and callouts render ABOVE them in z-order with their own dark pill / shadowed number. Do not change IconScene shape math.
- Hook title: HOOK_BOX.top moves 330 → 1240 (same band as callouts), maxWidth 840. Because the hook title occupies CALLOUT_BOX during scene 0, ScriptSchema rejects a callout on scenes[0] (superRefine) — this keeps the layout collision-free by construction.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Core — tokens, CalloutSchema, props passthrough, upper-third caption geometry, formatCount (tests first)</name>
  <files>packages/core/src/tokens.ts, packages/core/src/schemas.ts, packages/core/src/props.ts, packages/core/src/captionPages.ts, packages/core/src/callouts.ts, packages/core/src/index.ts, packages/core/test/captionPages.test.ts, packages/core/test/callouts.test.ts, packages/core/test/schemas.test.ts</files>
  <behavior>
    - formatCount(2000, {}) === "2,000"; formatCount(73, {suffix:"%"}) === "73%"; formatCount(20, {prefix:"~"}) === "~20"; formatCount(1234567, {}) === "1,234,567"; formatCount(0, {suffix:"%"}) === "0%"; formatCount(3.46, {decimals:1}) === "3.5"; formatCount(999.6, {}) === "1,000" (rounds before grouping). Must NOT use toLocaleString/Intl (locale-dependent in CI); use toFixed + regex grouping.
    - ScriptSchema accepts a scene with callout {kind:"count", value:73, suffix:"%", label:"of people"} and {kind:"pill", text:"Habit loop"} and {kind:"pill", text:"X", icon:"Repeat"}; rejects {kind:"count"} without value, negative value, unknown kind, pill text > 28 chars, label > 32 chars, unknown icon; rejects a callout on scenes[0] (hook) with a message mentioning the hook title.
    - Existing fixtures short45 and short75 script.json still parse (callout optional).
    - buildVideoProps: scene with callout → props.scenes[i].callout deep-equals the script callout; scene without callout → props.scenes[i] has NO `callout` key (Object.keys check), so the existing toEqual scene-range assertions stay valid. VideoPropsSchema.parse(props) succeeds both ways.
    - captionPages: for short45 and short75 every page has 1-3 tokens, fontSize 64..104, and captionBlockRect(p.fontSize, 1) satisfies rectWithinSafeZone AND bottom <= 640 (upper third) AND top >= 210. buildCaptionPages(same input) called twice yields deep-equal output (determinism).
  </behavior>
  <action>
    Write the tests first (new packages/core/test/callouts.test.ts; extend captionPages.test.ts and schemas.test.ts), run them RED, then implement:

    tokens.ts: add BRAND.captionDim = "#8C93A0" (dim grey for non-active caption words). Replace CAPTION_BOX with { centerX: 510, centerY: 420, maxWidth: 840, top: 210, bottom: 640 } (drop maxBottom; grep repo for maxBottom and fix any user). Set ICON_BOX.centerY 960, HOOK_BOX.top 1240, add CALLOUT_BOX = { centerX: 510, top: 1240, maxWidth: 840, maxHeight: 300 } and CALLOUT_TYPE = { countSize: 168, countWeight: 900, labelSize: 46, labelWeight: 700, pillSize: 52, pillWeight: 800, pillIconSize: 48 } (all as const). Remove TYPE.captionStroke only if nothing else references it after Task 2 (otherwise leave). Document the bands in a comment above the boxes.

    callouts.ts (new, pure, no Node/remotion imports since core is bundled by Remotion): export formatCount(value: number, opts: { decimals?: number; prefix?: string; suffix?: string }): string — toFixed(decimals ?? 0), split integer/fraction, group integer with /\B(?=(\d{3})+(?!\d))/g and ",", then prefix + number + suffix. Export from index.ts.

    schemas.ts: add CalloutSchema = z.discriminatedUnion("kind", [ z.object({ kind: z.literal("count"), value: z.number().nonnegative(), decimals: z.number().int().min(0).max(2).optional(), prefix: z.string().max(3).optional(), suffix: z.string().max(4).optional(), label: z.string().min(1).max(32).optional() }), z.object({ kind: z.literal("pill"), text: z.string().min(1).max(28), icon: z.enum(ICON_NAMES).optional() }) ]). (prefix/decimals are additive discretion beyond the owner's {kind,value,suffix?,label?} shape, needed to render the narration's "about 20" honestly as "~20".) SceneSchema gets callout: CalloutSchema.optional(). ScriptSchema gets .superRefine that adds an issue at path ["scenes",0,"callout"] if scenes[0].callout is set ("scene 0 cannot have a callout: hook title occupies the callout band"). Make sure ScriptSchema remains usable via .parse and its inferred type still works for buildVideoProps. VideoPropsSchema scene item gets callout: CalloutSchema.optional(). Export type Callout = z.infer<typeof CalloutSchema>.

    props.ts: in the scenes map, spread ...(scene.callout ? { callout: scene.callout } : {}) — no undefined key.

    captionPages.ts: keep createTikTokStyleCaptions paging, combineMs 600 and maxWords 3 defaults unchanged (determinism + "a few words per page"). Update captionBlockRect to center on CAPTION_BOX.centerY (new value) — no logic change needed beyond the token. Keep fitFontSize (single line: pages never contain "\n", and fit is computed against maxWidth so one line fits). Add export function rectWithinCaptionBand(r) returning r.top >= CAPTION_BOX.top && r.bottom <= CAPTION_BOX.bottom, used by tests.
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm vitest run packages/core && pnpm exec tsc -p packages/core --noEmit</automated>
  </verify>
  <done>All core tests (old + new) green; tsc clean (if packages/core has no tsconfig, run `pnpm exec tsc --noEmit -p .` at root or whatever the repo uses — check package.json/tsconfig first); formatCount/CalloutSchema exported from @pe/core.</done>
</task>

<task type="auto">
  <name>Task 2: Video — restyled Captions, CountUp/LabelPill/Callout overlays, Short wiring, hook move, short45 callouts</name>
  <files>packages/video/src/Captions.tsx, packages/video/src/callouts/CountUp.tsx, packages/video/src/callouts/LabelPill.tsx, packages/video/src/callouts/Callout.tsx, packages/video/src/Short.tsx, packages/video/src/scenes/HookTitle.tsx, fixtures/short45/script.json</files>
  <action>
    Captions.tsx: Props become Pick<VideoProps,"captionPages"> (drop accent; update the call in Short.tsx). Keep the page lookup by ms. Container: position absolute, left CAPTION_BOX.centerX - maxWidth/2, width maxWidth, top CAPTION_BOX.centerY, translateY(-50%), textAlign center, whiteSpace "pre" (single line, no wrapping), DISPLAY_FONT, fontWeight TYPE.captionWeight for ALL tokens (same weight avoids layout shift), fontSize page.fontSize, lineHeight TYPE.captionLineHeight. Remove WebkitTextStroke/paintOrder and any background. textShadow subtle: "0 2px 6px rgba(0,0,0,0.55), 0 0 18px rgba(0,0,0,0.35)". Per token: active (fromMs <= ms < toMs) → color BRAND.text (#F7F4EC white) with existing spring pop but smaller scale 1 → 1.06; every other token → color BRAND.captionDim, scale 1. Keep transform on inline-block spans only (no width change). Keep keys deterministic.

    callouts/CountUp.tsx: props { value, decimals?, prefix?, suffix?, label?, durationInFrames } (frame is Sequence-local). delay = 8 frames, countFrames = Math.max(1, Math.min(36, durationInFrames - 20)). n = interpolate(frame, [delay, delay + countFrames], [0, value], { easing: Easing.out(Easing.cubic), extrapolateLeft: "clamp", extrapolateRight: "clamp" }); display formatCount(n, {decimals, prefix, suffix}) — formatCount rounds, so the final frame shows exactly the target. Number: color BRAND.accent (#FFD23F, from tokens, NOT the accent prop), CALLOUT_TYPE.countSize/countWeight, DISPLAY_FONT, fontVariantNumeric "tabular-nums" (prevents jitter), same subtle text shadow as captions. Enter: spring({frame: frame - delay + 4, fps, config:{damping:13}}) drives scale 0.7→1 and opacity. Label (if any) below in BRAND.text, CALLOUT_TYPE.labelSize/labelWeight, maxWidth CALLOUT_BOX.maxWidth, centered. Fade out over the last 8 frames like IconScene. Deterministic: no Math.random/Date.

    callouts/LabelPill.tsx: props { text, icon?, durationInFrames }. Rounded pill (borderRadius 999), background "rgba(14,17,22,0.72)" (BRAND.ink at 72%), border "2px solid rgba(255,255,255,0.12)", padding "22px 44px", white text BRAND.text, CALLOUT_TYPE.pillSize/pillWeight, DISPLAY_FONT, optional icon via getIcon(icon) at pillIconSize in BRAND.accent with 18px gap, inline-flex centered. Pop-in: spring({frame: frame - 6, fps, config:{damping:12, stiffness:160}}) → scale interpolate [0,1]→[0.6,1], opacity [0,1]. Same 8-frame fade out.

    callouts/Callout.tsx: props { callout: Callout; durationInFrames }. Absolute-positioned wrapper: left CALLOUT_BOX.centerX - maxWidth/2, width maxWidth, top CALLOUT_BOX.top, maxHeight CALLOUT_BOX.maxHeight, display flex column, alignItems center. Switch on callout.kind → CountUp or LabelPill. These components must not depend on IconScene or Backdrop (Phase 2 overlay independence).

    Short.tsx: after the scene Sequences and before HookTitle/Captions, add a second map rendering, for each scene with scene.callout, a <Sequence from={starts[i]} durationInFrames={...same...} layout="none"><Callout callout={scene.callout} durationInFrames={...}/></Sequence>, with key `${scene.id}-callout`. Z-order bottom→top: Backdrop, IconScene sequences, Callout sequences, HookTitle, Captions. Pass captionPages only to Captions.

    HookTitle.tsx: uses HOOK_BOX.top (now 1240) — change width to HOOK_BOX.maxWidth and left to CALLOUT_BOX.centerX - HOOK_BOX.maxWidth/2 so it is centered within the safe zone (current left 60 + width 900 touches the right safe edge). No other change.

    fixtures/short45/script.json: add callouts to exactly two scenes, narration strings untouched (do NOT edit narration, words.json, or narration.mp3; no TTS/fal calls):
      - scene "habit": "callout": { "kind": "pill", "text": "Habit loop", "icon": "Repeat" } (owner-approved example label; narration describes cue→routine).
      - scene "outro": "callout": { "kind": "count", "value": 20, "prefix": "~", "label": "small choices a day" } (narration: "about 20 small choices a day"; "~" preserves the hedge — do not invent any other stat).
    After editing, prove narration is unchanged: `node -e` that compares JSON.parse of `/usr/bin/git show HEAD:fixtures/short45/script.json` scenes[].narration to the working copy and exits non-zero on any diff; and `/usr/bin/git diff --stat fixtures/short45` shows only script.json.

    Then type-check the video package (pnpm exec tsc with the repo's tsconfig) and grep that no Math.random was introduced: `pnpm run check:random`.
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm vitest run && pnpm run check:random && pnpm run check:pins && /usr/bin/git diff --name-only fixtures/ | grep -vx 'fixtures/short45/script.json' | wc -l | grep -qx '[[:space:]]*0'</automated>
  </verify>
  <done>Type-check clean; all vitest green; fixture diff limited to script.json with identical narration; Short.tsx renders Callout as its own overlay layer.</done>
</task>

<task type="auto">
  <name>Task 3: Render short45 + stills, visual check, smoke, commit, STATE row, SUMMARY, push</name>
  <files>.planning/STATE.md, .planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md</files>
  <action>
    1. Render + smoke in one step (smoke renders fixtures/short45 to out/short45.mp4 and writes out/short45.props.json): `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm run smoke`. Must print PASS.
    2. Stills: `pnpm run stills out/short45.mp4 out/stills/restyle` (extract-stills.sh takes <mp4> <outDir>; it writes t00_0s, t01_2s, t_p25/50/75, t_last). Additionally grab callout frames with ffmpeg using scene startMs from out/short45.props.json: habit_pill.png at (habit.startMs + 1200ms) and outro_count.png at (outro.startMs + 2500ms, after the count settles), e.g. `ffmpeg -v error -y -ss <sec> -i out/short45.mp4 -frames:v 1 out/stills/restyle/habit_pill.png`. Also mid_count.png at (outro.startMs + 700ms) to show the count mid-ease.
    3. Read 3-4 of the PNGs (t01_2s, habit_pill, mid_count, outro_count) with the Read tool and check: captions single line in the upper third, current word white and others grey, no stroke box; hook title sits below the icon on t01_2s and does not overlap captions; pill and gold number sit below the icon ring, clear of captions and the bottom 320px; outro_count shows "~20". If anything overlaps or clips, adjust the tokens in packages/core/src/tokens.ts (keep tests green) and re-run steps 1-3.
    4. `pnpm vitest run` and `pnpm run smoke` both green on the final code.
    5. Commit (stage explicit paths with /usr/bin/git add: packages/core, packages/video, fixtures/short45/script.json; NOT out/): message file in the scratchpad, e.g. "feat(quick-261202-miv): upper-third dim/bright captions + gold count-up and label-pill callouts" with a body listing the changes, ending with the line "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"; `/usr/bin/git commit -F <msgfile>`.
    6. Write .planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md (frontmatter status: complete; what changed, layout bands, fixture callouts, stills paths, test/smoke results, notes for Phase 2: Captions and Callout are overlay layers in Short.tsx, swap IconScene only). Add a row to the STATE.md "Quick Tasks Completed" table: `| 261202-miv | Upper-third dim/bright captions + gold count-up / label-pill callouts | 2026-12-02 | <feat commit short sha> |`, and mark the 2026-12-02 caption-restyle todo done if STATE lists it as a pending todo. STATE.md already has an uncommitted modification at start — include it. Commit docs with message "docs(quick-261202-miv): summary and state" (same Co-Authored-By trailer).
    7. `/usr/bin/git push origin main` (if HEAD is detached, push with `/usr/bin/git push origin HEAD:main`).
  </action>
  <verify>
    <automated>cd /Applications/MAMP/htdocs/psychology-explained && source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && pnpm vitest run && test -f out/short45.mp4 && ls out/stills/restyle/habit_pill.png out/stills/restyle/outro_count.png && grep -q '261202-miv' .planning/STATE.md && grep -q 'status: complete' .planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md && /usr/bin/git status --porcelain -- packages fixtures .planning | wc -l | grep -qx '[[:space:]]*0'</automated>
  </verify>
  <done>Smoke PASS, stills visually checked, two commits on main pushed to origin, STATE row and SUMMARY present.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| script.json (LLM-generated in later phases) → renderer | callout fields come from model output and are rendered as text |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-miv-01 | Tampering | CalloutSchema | mitigate | zod length caps (text 28, label 32, prefix 3, suffix 4), nonnegative value, enum icons; React text rendering (no dangerouslySetInnerHTML) |
| T-miv-02 | Repudiation / accuracy | fixture callouts | mitigate | callouts restricted to claims already in narration ("~20" keeps the "about" hedge); narration diff check in Task 2 |
| T-miv-03 | Denial of service | render determinism | mitigate | no Math.random/Date in new components; `pnpm run check:random` gate |
| T-miv-SC | Tampering | package installs | accept | no new dependencies are installed |
</threat_model>

<verification>
- pnpm vitest run green (core caption band + determinism, formatCount, CalloutSchema, props passthrough).
- pnpm run smoke PASS; out/short45.mp4 1080x1920 h264/aac.
- Stills in out/stills/restyle/ show upper-third captions (white current word, grey others), pill under the icon in the habit scene, gold "~20" in the outro.
- fixtures/short45 narration, words.json, narration.mp3 unchanged.
</verification>

<success_criteria>
Owner-approved caption + callout style live in the renderer, schema-driven and optional, short45 re-rendered with two callouts, all tests and smoke green, committed and pushed with STATE/SUMMARY updated.
</success_criteria>

<output>
Create `.planning/quick/261202-miv-caption-restyle-callouts/261202-miv-SUMMARY.md` when done
</output>

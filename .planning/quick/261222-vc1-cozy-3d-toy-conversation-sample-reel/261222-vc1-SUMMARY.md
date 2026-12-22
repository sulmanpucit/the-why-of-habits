---
quick_id: 261222-vc1
status: complete
date: 2026-12-22
---
# Summary: cozy 3D-toy conversation sample reel

- `prototypes/cozy/gen-assets.ts` + `manifest.json`: fal.ai generator (nano-banana t2i/edit, eleven-v3 auditions). Stages used:
  chars, voices, voices2, voices3, scenes, closeups. 70 images and 17 voice clips generated (well inside the $5 approved).
- Character refs committed in `prototypes/cozy/refs/` (Nora = candidate 2, Pip = candidate 1, plus 4 wide-scene refs).
- `.github/workflows/proto-assets.yml`: manual only, contents read, uploads an artifact; `audio` stage voices the dialogue.
- `make-audio.ts`: CONVO_TTS=fal, CONVO_OUT, ASKER/EXPLAINER_VOICE and _TEMPO (atempo, word timings rescaled).
- Owner voice picks: Pip = George (1.0), Nora = Jessica slowed to 0.88 (owner wanted a younger, slower voice).
- `ProtoCozy` (packages/video/src/proto/cozy/CozyReel.tsx): env prop (campfire|cafe|desk|rooftop|park), cut per line,
  mouth/blink frame swaps, push-in, seeded embers/rain/dust/leaves, top caption. Campfire reel rendered: 51.9 s, 1080x1920 h264/aac.
- Known: 768x1344 source upscaled (soft); café Pip close-up shows a ghosted Nora in the background; close-ups face camera.
- Tests 693 passed / 1 skipped; secret-scan and unseeded-random checks pass. Production pipeline untouched.

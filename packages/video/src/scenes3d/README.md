# scenes3d (retired clay kit)

The clay 3D kit (ClayStage, sets, rigs, PillPerson) is superseded by the neon motion beats in `../neon` and `../beats` (D-01 revised 2026-12-03, after the owner rejected the clay slice). `Short` no longer routes to it: props with `beats` render `NeonShort`, and everything else renders the flat IconScene path. The code stays only as history, together with its `rigs.test.ts`, until a cleanup removes it along with the `three`, `@react-three/fiber` and `@remotion/three` dependencies.

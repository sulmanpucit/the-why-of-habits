# The Why Of Habits (Psychology Explained)

Automated pipeline that renders one short-form psychology video per day with Remotion and publishes it to YouTube Shorts (channel: [@TheWhyOfHabits](https://www.youtube.com/@TheWhyOfHabits)). Policy pages: https://sulmanpucit.github.io/the-why-of-habits/

## Setup

Node 22 and pnpm 12 (`corepack enable`), then:

```
pnpm install
pnpm run pipeline render --dir fixtures/short45 --out out/short45.mp4 --concurrency 2
```

TTS uses Python edge-tts (`pip install -r packages/audio/python/requirements.txt`).

## Secrets

Secrets live only in GitHub Secrets, never in the repo (D-08). `scripts/secret-scan.sh` runs in CI on every push.

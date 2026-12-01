# Platform Setup Checklist (PUB-05)

**Scope (D-16, 2026-12-01): YouTube Shorts only.** Instagram, TikTok and the Meta app are out of v1.

Some steps need a human: browser consent, identity/phone verification, and accepting terms of service. Report results back with NO secrets (D-08).

## (A) Registration country (D-15)

Portugal. YPP (YouTube Partner Program) is available there. Payouts need a real address and tax details in the registration country.

## (B) YouTube channel

1. The owning Google account must have 2FA on (T-01-20): myaccount.google.com > Security > 2-Step Verification.
2. The channel is a **Brand Account** under the owner's Google account: "The Why Of Habits", handle **@TheWhyOfHabits**. "Psychology Explained" and ~8 variants were taken (D-13 outcome).
3. Complete phone verification in YouTube Studio when prompted (needed for custom thumbnails and longer uploads).
4. Set Studio > Settings > Channel > Country of residence = Portugal.

## (C) GitHub repo and policy pages (D-17)

1. The public repo is `sulmanpucit/the-why-of-habits`.
2. GitHub Pages serves `/docs` on `main`:
   - Home: https://sulmanpucit.github.io/the-why-of-habits/
   - Privacy: https://sulmanpucit.github.io/the-why-of-habits/privacy.html
   - Terms: https://sulmanpucit.github.io/the-why-of-habits/terms.html

## (D) Google Cloud (YouTube Data API)

1. Project `why-of-habits-pipeline` (console.cloud.google.com), owned by the owner's Google account.
2. **YouTube Data API v3** enabled.
3. Google Auth Platform > Branding: app name "Why Of Habits Uploader", support email, homepage, privacy and terms URLs from (C), and authorized domain `sulmanpucit.github.io`.
4. Audience: user type **External**. **Publish app** so the status reads **In production** BEFORE any token is minted, because tokens minted in Testing expire after 7 days. Expect the "Google hasn't verified this app" screen when authorizing: click Advanced, then continue.
5. Data Access scopes:
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube` (D-14 needs `videos.list` and `videos.delete`)
6. Clients: Desktop OAuth client `pipeline-desktop`. The client secret is shown only once at creation. Download the JSON and keep it LOCAL ONLY. It goes into GitHub Secrets in Plan 05.
7. When minting the refresh token (Plan 05), pick the **The Why Of Habits** channel/Brand Account on the account chooser, not the personal channel.

## (E) Secrets rule (D-08)

Never commit tokens, client secrets, client JSON or .env files, and never paste them into chat. Secrets go only into GitHub Secrets via `gh secret set`. If a secret leaks, rotate it immediately (Clients > pipeline-desktop > Add secret, then disable the old one).

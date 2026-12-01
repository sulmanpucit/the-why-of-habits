# Platform Setup Checklist (PUB-05)

Human-only steps. These need browser consoles, identity/phone verification and ToS acceptance, which platform ToS forbid automating. Start all of them on day one (D-12): app review, audit and consent states take days to weeks.

After each section, report the listed items back with NO secrets (D-08).

## (A) Registration country (D-15)

Register all accounts in one EU country. TikTok Creator Rewards is only available in DE/FR within the EU. YPP (YouTube Partner Program) is available EU-wide. If you do not use DE or FR, that is allowed, but it gets flagged in PLATFORM-STATUS.md and revisited before Phase 4.

Record in PLATFORM-STATUS.md:
- Registration country

## (B) YouTube channel

1. Use a Google account with 2FA enabled (T-01-20): myaccount.google.com > Security > 2-Step Verification.
2. Create the channel "Psychology Explained" (D-13). Choose handle @PsychologyExplained. If taken, use a close variant such as @PsychologyExplainedDaily and record it.
3. Complete phone verification if prompted (needed for longer uploads and custom thumbnails).

Record in PLATFORM-STATUS.md:
- Channel URL and handle

## (C) Google Cloud (YouTube Data API)

1. console.cloud.google.com > create a new project. Note the project ID.
2. APIs & Services > Library > enable **YouTube Data API v3**.
3. APIs & Services > OAuth consent screen: user type **External**, set app name and support email.
4. Add scopes:
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/youtube` (broader scope required because D-14 needs `videos.delete` and `videos.list`)
5. Click **Publish app** so Publishing status reads **In production** BEFORE any token is minted. Tokens minted while in Testing expire after 7 days. Expect the "Google hasn't verified this app" screen when authorizing later: click Advanced, then continue.
6. APIs & Services > Credentials > Create credentials > OAuth client ID > application type **Desktop app**.
7. Keep the client ID and client secret LOCAL ONLY. Never paste them into any repo file or chat. They go into GitHub Secrets in Plan 05.

Record in PLATFORM-STATUS.md:
- GCP project ID
- Consent screen publishing status (must read "In production")
- Desktop OAuth client exists (yes/no only)

## (D) Instagram

1. Enable 2FA on the Instagram account (T-01-20) and on the linked Meta account.
2. Create the account (name "Psychology Explained" or a close variant).
3. Settings > Account type and tools > switch to **Professional** (Business or Creator).
4. Create or link a **Facebook Page** to the Instagram account.

Record in PLATFORM-STATUS.md:
- IG username, account type, linked Facebook Page name

## (E) Meta developer app

1. developers.facebook.com > create an app, type **Business**.
2. Add the **Instagram** product.
3. Prefer the **Facebook Login for Business** variant: it supports the resumable upload planned for Phase 4.
4. Note the requested permissions (content publish, basic).
5. Development mode is acceptable for an owner-only account. Note whether app review / Protected Premium Access (PPA) is required.

Record in PLATFORM-STATUS.md:
- Meta app ID, mode, login variant, PPA required (yes/no)

## (F) TikTok

1. Create the TikTok account and enable 2FA (T-01-20).
2. developers.tiktok.com > register as a developer > create an app.
3. Add the **Content Posting API**, enable **Direct Post**, and request scope `video.publish`.
4. Optionally add `video.upload` for the inbox/draft fallback.
5. The audit submission itself happens in Plan 05, using the sample render as the demo video. Until audited, an app can only post private-only.

Record in PLATFORM-STATUS.md:
- TikTok username, app ID, products, scopes requested

## (G) Secrets rule (D-08)

Never commit tokens, client secrets or .env files, and never paste them into chat. Secrets go only into GitHub Secrets via `gh secret set`. If a secret leaks, rotate it immediately.

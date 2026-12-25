# Football Stories — v1.0 release priorities

Updated on 2026-12-25 against the integrated release candidate and owner-reported preview tests.
Do not redesign Home or Matches or increase football API request rates merely to improve audit scores.

## P0 — Accounts, security, and release blockers
- [x] Inspect current authentication implementation and add Google/Microsoft PKCE code paths in this change.
- [x] Add automated mocked OAuth and email-login regression tests.
- [x] Owner confirmed Google login worked in the integrated preview. Email signup and confirmation/login were also reported successful.
- [x] Verified the disposable email account and its saved Getafe favorite in Supabase; owner confirmed the corresponding Brevo contact was created and the Getafe crest displays in pinned favorites.
- [ ] Microsoft Entra registration/provider configuration is resumed at the owner's request; awaiting the owner's Azure free-account setup/default directory. Complete the remaining sign-in, identity linking, cancellation, logout, session renewal, password recovery, cross-device Following synchronization and phone/PWA checks (see OAUTH-SETUP.md).
- [x] Implement gated in-app deletion and a public deletion resource with an email-request fallback; mocked cross-origin, recent-authentication, identity and failure tests pass.
- [x] Disposable account deletion passed in the gated preview on 2026-12-24: owner submitted the request; Supabase verified zero remaining Auth user, identities, sessions, refresh tokens and storage objects for the test UUID; the Brevo screenshot returned to the original four contacts with the test contact absent. The preview-only test flag is configured off for the next deployment. Production deletion remains disabled until final approval (see ACCOUNT-DELETION-SETUP.md).
- [x] Live database inventory confirmed three public tables, no public foreign keys referencing Auth users, and no Storage buckets or objects. RLS is enabled everywhere; `api_cache` and `players` are backend-only; `news_articles` permits public SELECT only for published rows, without public writes.
- [ ] Complete provider retention, backup lifecycle, post-deletion access checks on other devices and any remaining privacy review before production activation.
- [x] Prepare source-based privacy policy revision for accounts, synced favorites, social login and email processing; replace misleading nonfunctional cookie switches.
- [ ] Confirm retention, controller details, provider settings, actual analytics and applicable consent; approve final policy.
- [x] Owner confirmed that football96editz0@gmail.com receives email for Football Stories support and privacy requests.
- [ ] Verify the signed-out deletion request link and reply workflow before launch.
- [x] Fresh Supabase security/performance advisors reviewed. The RLS-without-policies notices are expected for the two private backend tables. The only other security warning is leaked-password protection, a Pro-plan feature; no paid upgrade was made. Do not remove the currently unused player search index without workload evidence.
- [x] Prepare guest newsletter inbox-code confirmation, one-use expiry, rate limits and same-origin checks; do not write to Brevo before proof of email ownership. Nine new mocked tests pass (87 total); see NEWSLETTER-CONFIRMATION.md.
- [ ] Verify actual transactional code delivery, confirmation and Brevo list membership with a disposable address on the preview; confirm unsubscribing and preference changes.
- [x] Add server-side disposable-email protection from a 12,717-domain CC0 list and fail-closed password-registration inbox verification. Install and SQL-test the matching Supabase Before User Created hook.
- [ ] Owner authorized activating the shared Auth hook; enable it in the Football Stories Supabase dashboard and confirm actual blocked/allowed signup plus existing sign-in. See REGISTRATION-SECURITY.md.
- [ ] Verify remaining environment/key scopes, broader signup abuse controls and secure backup/recovery.
- [ ] Confirm football data and media rights and relevant privacy/store requirements.

- [x] Implement the dedicated password recovery page, server-verified inbox code, legacy reset-link compatibility, and stable login/signup artwork. All 95 mocked regression tests pass.
- [ ] Add the recovery OTP to the existing Supabase reset email template and test real password reset delivery, then verify the artwork scroll repair on desktop/mobile (see PASSWORD-RECOVERY.md).
- [x] Direct email/password deletion tested successfully with a fresh disposable identity, as verified above. The next preview disables deletion again.
- [x] Remove diagonal accent lines from login, signup, reset and deletion artwork; style Back to account and immediately refresh the header and favorites upon successful deletion.
- [x] Fix newsletter personalization to use only confirmed current-account or isolated guest favorites, preserve manual league choices and leave personalized alerts opt-in. All 99 mocked regression tests pass.
- [ ] Verify revised account screens and opt-in/personalization behavior on the deployed preview, including on mobile.

## Preview acceptance update — 2026-12-25
- [x] Owner confirmed Microsoft sign-in/sign-up and inbox ownership confirmation, plus preference toggles. Google had already been verified. Cross-device sessions and installed-app OAuth still need real-device testing.
- [x] Owner confirmed password recovery and newsletter code delivery; the test Brevo contact was verified. Scope the remaining newsletter checks to opt-out and cross-device behavior.
- [x] The owner updated only the Preview football-data.org credential. A same-source preview redeployment was verified Ready. Top scorers returned data for all eight supported competitions (Premier League and Champions League owner-reported; La Liga, Serie A, Bundesliga, Ligue 1, Primeira Liga and Brasileirão API-tested). Reliable assists remain unavailable on the current provider plan; do not fabricate them. Bundesliga initially failed and then passed on retest.
- [x] Shared header and Videos favicon now reference the existing, byte-identical legal-logo.png. Removed roughly 77 KB of repeated raw base64 from each file (~60 KB gzip each); actual network savings depend on cache state and compression. No layout or football provider changes.
- [ ] Obtain live mobile/desktop PageSpeed baselines; local Chromium executable is unavailable in this workspace. Physical-device checks remain required.

## P1 — Performance and functional validation (next)
- [ ] Capture mobile and desktop PageSpeed reports for Home, Matches and News before modifying working code. Prioritize observed LCP, INP and CLS issues plus accessibility.
- [x] Externalize identical homepage/legal-page embedded assets; homepage HTML reduced about 90%, legal pages about 92%. Reduce invisible news fetches and fix selected search accessibility issues.
- [ ] Verify the integrated preview visually, run new PageSpeed measurements and continue targeting measured mobile bottlenecks.
- [ ] Verify live fixtures, scores, stats and API failures without inventing missing stats or increasing refresh frequencies. Preview logs confirmed API-Football authentication failure; the owner will fix the score provider credential separately. Club/standings data uses Football-data.org. Verify both scoped preview credentials before redeploying, and keep production credentials unchanged.
- [ ] Verify dynamic navigation, Following, news search, video playback, responsive layouts and light/dark mode.

## P1 — PWA device verification
- [ ] Android Chrome and Samsung Internet; iPhone Safari and installed PWA.
- [ ] Short/Full/Form standings and sticky clubs; compact News/Videos headers, unchanged Home/Matches.
- [ ] Real-device offline retry, connection recovery, service-worker update cycle and installed OAuth return/session behavior.
- [x] Mock-based PWA tests cover network-only API/account requests, static-cache isolation, offline navigation fallback, installed-app update prompts and exactly-once reload after service-worker activation or timeout. Real-device verification remains required.

## P2 — Web launch
- [ ] Confirm permanent production domain before TWA packaging.
- [x] Verified all 30 sitemap URLs map to existing files in the release source.
- [ ] Confirm the stable launch domain, complete canonical/OG metadata where missing, submit sitemap in Search Console, and verify indexing and sharing previews.
- [ ] Verify analytics, cache effectiveness, actual provider traffic/cost and backup recovery.

## P2 — Android and Google Play
- [ ] Confirm final app title/package ID/domain; inspect existing Android release scaffolding.
- [x] Existing `android/README.md` documents the TWA and signing release gate. Verified the manifest icon files are PNGs with the declared 192×192, 512×512 and maskable 512×512 dimensions. A signed Android bundle and real Digital Asset Links remain pending.
- [x] Verified Google Play policy as of 2026-12-24: new standard phone apps must target API 36 or newer. Applicable newly created personal accounts need at least 12 continuous closed testers for 14 days before applying for production access.
- [ ] Generate TWA targeting API 36+, configure signing/Digital Asset Links, and test a signed AAB. The current development environment has Java but lacks a configured Android SDK and Bubblewrap; use a trusted Android build environment.
- [ ] Prepare store assets, accurate Data safety disclosures/content rating, deletion and privacy links; complete account-holder verification, testing and submission.

## After v1.0
Push notifications, advanced personalization/statistics, actual popularity-based news themes, official iOS app, monetization.

Source review does not equal physical-device or production verification. Mark requirements complete only after evidence.

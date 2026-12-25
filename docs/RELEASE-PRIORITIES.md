# Football Stories — v1.0 release priorities

Updated on 2026-12-25 against the integrated release candidate and owner-reported preview tests.
Do not redesign Home or Matches or increase football API request rates merely to improve audit scores.

## P0 — Accounts, security, and release blockers
- [x] Inspect current authentication implementation and add Google/Microsoft PKCE code paths in this change.
- [x] Add automated mocked OAuth and email-login regression tests.
- [x] Owner confirmed Google login worked in the integrated preview. Email signup and confirmation/login were also reported successful.
- [x] Verified the disposable email account and its saved Getafe favorite in Supabase; owner confirmed the corresponding Brevo contact was created and the Getafe crest displays in pinned favorites.
- [x] Microsoft Entra registration and Supabase provider configuration completed; owner verified Microsoft and Google login.
- [ ] Complete remaining identity-linking, cancellation, logout/session renewal, cross-device Following sync and installed PWA-specific checks (see OAUTH-SETUP.md).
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
- [x] Externalize all 22 embedded article images, reusing nine existing assets and adding thirteen byte-identical video thumbnails. Raw article HTML measured 1,693,656 to 108,739 bytes (94% smaller); local gzip measurement 1,220,819 to 21,893 bytes (98% smaller). This measures the HTML only, not the complete page transfer or a Lighthouse score. Retain the self-contained offline logo. No layout or provider changes.
- [ ] Verify the integrated preview visually, run new PageSpeed measurements and continue targeting measured mobile bottlenecks.
- [x] Desktop cloud-browser smoke test: homepage, legacy article and its article/videos/explore tabs (thumbnails rendered), news feed (312 displayed stories), keyword search (34 results for Ronaldo), and a database-driven article loaded. Matches showed an empty Christmas Day and populated Boxing Day fixtures; Premier League standings populated. These verify UI/data flow, not independent factual accuracy.
- [ ] External PageSpeed attempt on the protected preview was redirected to Vercel login; do not treat its results as Football Stories metrics. Keep preview protection enabled; measure a permitted audit target after launch authorization or with a trusted local browser.
- [x] Fix duplicate league-follow hearts observed on standings when the API logo renders after the favorites observer. Insert the badge as a separate DOM node, preserving the existing heart and click handler. No data or layout changes; desktop preview browser retest confirmed a single follow heart after both Premier League and Serie A standings loaded.
- [ ] Verify live fixtures, scores, stats and API failures without inventing missing stats or increasing refresh frequencies. Preview logs confirmed API-Football authentication failure; the owner will fix the score provider credential separately. Club/standings data uses Football-data.org. Verify both scoped preview credentials before redeploying, and keep production credentials unchanged.
- [x] Owner confirmed the preview mobile navigation, Home, Matches, News, Videos, authentication, dark mode and favorite logos looked fine. Detailed individual device/browser and cross-device scenarios remain open.

## P1 — PWA device verification
- [ ] Android Chrome and Samsung Internet; iPhone Safari and installed PWA.
- [ ] Short/Full/Form standings and sticky clubs; compact News/Videos headers, unchanged Home/Matches.
- [ ] Real-device offline retry, connection recovery, service-worker update cycle and installed OAuth return/session behavior.
- [x] Mock-based PWA tests cover network-only API/account requests, static-cache isolation, offline navigation fallback, installed-app update prompts and exactly-once reload after service-worker activation or timeout. Real-device verification remains required.
- [x] Desktop preview browser verified the branded offline page and its Try again button navigated to Home when connected. Hardened the service worker install against redirected, wrong-content, failed or private/no-store offline responses; a failed mandatory preload leaves the previous worker intact. Added precache and retry regression coverage; 123 automated tests pass. Live protected preview cache headers could not be verified; real-device installation and offline navigation remain pending.
- [ ] Supabase dashboard session expired during the auth-hook activation check. Function installation and prior SQL verification do not prove the hook is enabled. Recheck the switch with an authorized dashboard session; no shared auth settings were changed during this pass.

## P2 — Web launch
- [ ] Final custom domain deferred by owner on 2026-12-25. Keep the existing public address unchanged; do not finalize verified Android app links or publish a signed production package until the domain is selected.
- [x] Verified the original 30 sitemap URLs map to existing files in the release source; added the existing public standings page to the current-domain sitemap (31 entries).
- [ ] Confirm the stable launch domain, complete canonical/OG metadata where missing, submit sitemap in Search Console, and verify indexing and sharing previews.
- [ ] Verify analytics, cache effectiveness, actual provider traffic/cost and backup recovery.

## Production activation gate — prepared 2026-12-25
- Production still points to the existing main deployment; the integrated release and all changes remain Preview-only. Do not promote until owner explicitly approves.
- Environment metadata (no values inspected): score and standings keys, Supabase server credentials, Brevo, Redis and cron variables are present for both environments; deployment-specific value validity is not guaranteed. The release-branch Redis overrides are scoped to Preview. Auth and deletion activation flags are Preview-only; test-account identifiers must NEVER be assigned to Production.
- Latest preview read-only smoke tests: OAuth providers lists Google and Azure, unsigned session returns user:null, deletion gate returns enabled:false, yesterday's date scores returned ok:true (zero fixtures; this does not prove a fresh upstream call). No provider quotas or credential values changed.
- Before release: separately confirm production football provider credentials and readiness; configure FS_OAUTH_GOOGLE_ENABLED=true and FS_OAUTH_MICROSOFT_ENABLED=true for Production, verify exact callback and recovery URLs for the chosen domain, and verify both sign-in methods. Only after completing the data-retention/privacy and cross-device deletion checks and explicit owner approval, set FS_BREVO_DEDICATED and FS_ACCOUNT_DELETION_ENABLED to true for Production. Test-user flags remain Preview-only. Verify a fresh disposable identity, never an owner/customer account. Do not send marketing or toggle scheduled delivery during smoke tests.
- After the owner chooses a custom domain: configure DNS and TLS, update Supabase Site URL/approved redirects and OAuth callbacks as needed, canonical and social URL metadata, sitemap/robots, Search Console verification, app manifest scope, Android TWA verified links (Digital Asset Links), and public privacy/deletion URLs. Existing domain remains functional until migration is verified. Public pages use domain-neutral metadata for now.
- Privacy/crawler readiness: Following and Privacy Settings now request no indexing; this is not access control. The signed-out account-deletion resource remains reachable and in the sitemap. Standings, Clubs and Matches now have domain-neutral share metadata.
- Session privacy: removed persistent profile hints from the header and account page; the account avatar now appears only after server verification, rechecks on foreground return and hides on session errors. Concurrent session reads from the header, favorites and account page share a request, without caching an identity. Mock tests cover unauthorized and failed responses, fresh reads and invalidation during deletion. Owner confirmed the two-tab sign-out test: returning to the other tab changes the avatar back to Login. Separate-device session and deletion checks remain open.

## P2 — Android and Google Play
- [ ] Confirm final app title/package ID/domain; inspect existing Android release scaffolding.
- [x] Existing `android/README.md` documents the TWA and signing release gate. Verified the manifest icon files are PNGs with the declared 192×192, 512×512 and maskable 512×512 dimensions. A signed Android bundle and real Digital Asset Links remain pending.
- [x] Verified Google Play policy as of 2026-12-24: new standard phone apps must target API 36 or newer. Applicable newly created personal accounts need at least 12 continuous closed testers for 14 days before applying for production access.
- [ ] Generate TWA targeting API 36+, configure signing/Digital Asset Links, and test a signed AAB. The current development environment has Java but lacks a configured Android SDK and Bubblewrap; use a trusted Android build environment.
- [ ] Prepare store assets, accurate Data safety disclosures/content rating, deletion and privacy links; complete account-holder verification, testing and submission.

## After v1.0
Push notifications, advanced personalization/statistics, actual popularity-based news themes, official iOS app, monetization.

Source review does not equal physical-device or production verification. Mark requirements complete only after evidence.

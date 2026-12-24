# Football Stories — v1.0 release priorities

Updated on 2026-12-24 against the integrated release candidate and owner-reported preview tests.
Do not redesign Home or Matches or increase football API request rates merely to improve audit scores.

## P0 — Accounts, security, and release blockers
- [x] Inspect current authentication implementation and add Google/Microsoft PKCE code paths in this change.
- [x] Add automated mocked OAuth and email-login regression tests.
- [x] Owner confirmed Google login worked in the integrated preview. Email signup and confirmation/login were also reported successful.
- [x] Verified the disposable email account and its saved Getafe favorite in Supabase; owner confirmed the corresponding Brevo contact was created and the Getafe crest displays in pinned favorites.
- [ ] Microsoft Entra registration/provider configuration is postponed at the owner's request. Complete the remaining sign-in, identity linking, cancellation, logout, session renewal, password recovery, cross-device Following synchronization and phone/PWA checks (see OAUTH-SETUP.md).
- [x] Implement gated in-app deletion and a public deletion resource with an email-request fallback; mocked cross-origin, recent-authentication, identity and failure tests pass.
- [ ] Complete the disposable account deletion in the gated preview and verify removal from Auth and Brevo. Production deletion remains disabled until verified and approved (see ACCOUNT-DELETION-SETUP.md).
- [ ] Complete database/storage and email data inventory, retention review, backup lifecycle and post-deletion access checks before production activation.
- [x] Prepare source-based privacy policy revision for accounts, synced favorites, social login and email processing; replace misleading nonfunctional cookie switches.
- [ ] Confirm retention, controller details, provider settings, actual analytics and applicable consent; approve final policy.
- [x] Owner confirmed that football96editz0@gmail.com receives email for Football Stories support and privacy requests.
- [ ] Verify the signed-out deletion request link and reply workflow before launch.
- [ ] Review Supabase RLS, environment/key scopes, endpoint protections, signup abuse/rate limits and secure backups. Verify football data and media rights and relevant privacy/store requirements before public launch.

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
- [ ] Submit sitemap in Search Console; validate indexing, titles, canonical tags and sharing previews.
- [ ] Verify analytics, cache effectiveness, actual provider traffic/cost and backup recovery.

## P2 — Android and Google Play
- [ ] Confirm final app title/package ID/domain; inspect existing Android release scaffolding.
- [x] Existing `android/README.md` documents the TWA and signing release gate. Verified the manifest icon files are PNGs with the declared 192×192, 512×512 and maskable 512×512 dimensions. A signed Android bundle and real Digital Asset Links remain pending.
- [ ] Generate TWA, configure signing/Digital Asset Links, test signed AAB; verify current Google Play target SDK and testing requirements.
- [ ] Prepare store assets, accurate Data safety disclosures/content rating, deletion and privacy links; complete account-holder verification, testing and submission.

## After v1.0
Push notifications, advanced personalization/statistics, actual popularity-based news themes, official iOS app, monetization.

Source review does not equal physical-device or production verification. Mark requirements complete only after evidence.

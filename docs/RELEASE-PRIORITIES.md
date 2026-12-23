# Football Stories — v1.0 release priorities

Reviewed on 2026-12-23 against the release-candidate source at e08c515.
Do not redesign Home or Matches or increase football API request rates merely to improve audit scores.

## P0 — Accounts, security, and release blockers
- [x] Inspect current authentication implementation and add Google/Microsoft PKCE code paths in this change.
- [x] Add automated mocked OAuth and email-login regression tests.
- [ ] Configure and verify the external providers (see OAUTH-SETUP.md), including test accounts for each provider, existing account identity linking, cancellation, logout, session renewal, password recovery, Following synchronization and phone/PWA behavior.
- [x] Implement gated in-app deletion and a public deletion resource with an email-request fallback; mocked cross-origin, recent-authentication, identity and failure tests pass.
- [ ] Verify actual database/storage and email data inventory, test a disposable account end-to-end, and enable the deletion gate only after verification (see ACCOUNT-DELETION-SETUP.md).
- [x] Prepare source-based privacy policy revision for accounts, synced favorites, social login and email processing; replace misleading nonfunctional cookie switches.
- [ ] Confirm retention, controller details, provider settings, actual analytics and applicable consent; approve final policy.
- [x] Owner confirmed that football96editz0@gmail.com receives email for Football Stories support and privacy requests.
- [ ] Verify the signed-out deletion request link and reply workflow before launch.
- [ ] Review Supabase RLS, environment/key scopes, endpoint protections, signup abuse/rate limits and secure backups. Verify football data and media rights and relevant privacy/store requirements before public launch.

## P1 — Performance and functional validation (next)
- [ ] Capture mobile and desktop PageSpeed reports for Home, Matches and News before modifying working code. Prioritize observed LCP, INP and CLS issues plus accessibility.
- [x] Externalize identical homepage/legal-page embedded assets; homepage HTML reduced about 90%, legal pages about 92%. Reduce invisible news fetches and fix selected search accessibility issues.
- [ ] Verify the integrated preview visually, run new PageSpeed measurements and continue targeting measured mobile bottlenecks.
- [ ] Verify live fixtures, scores, stats and API failures without inventing missing stats or increasing refresh frequencies.
- [ ] Verify dynamic navigation, Following, news search, video playback, responsive layouts and light/dark mode.

## P1 — PWA device verification
- [ ] Android Chrome and Samsung Internet; iPhone Safari and installed PWA.
- [ ] Short/Full/Form standings and sticky clubs; compact News/Videos headers, unchanged Home/Matches.
- [ ] Real-device offline retry, connection recovery, service-worker update cycle and installed OAuth return/session behavior.

## P2 — Web launch
- [ ] Confirm permanent production domain before TWA packaging.
- [ ] Submit sitemap in Search Console; validate indexing, titles, canonical tags and sharing previews.
- [ ] Verify analytics, cache effectiveness, actual provider traffic/cost and backup recovery.

## P2 — Android and Google Play
- [ ] Confirm final app title/package ID/domain; inspect existing Android release scaffolding.
- [ ] Generate TWA, configure signing/Digital Asset Links, test signed AAB; verify current Google Play target SDK and testing requirements.
- [ ] Prepare store assets, accurate Data safety disclosures/content rating, deletion and privacy links; complete account-holder verification, testing and submission.

## After v1.0
Push notifications, advanced personalization/statistics, actual popularity-based news themes, official iOS app, monetization.

Source review does not equal physical-device or production verification. Mark requirements complete only after evidence.

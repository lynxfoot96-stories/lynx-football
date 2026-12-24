# Football Stories — account deletion and privacy release gate

The public deletion resource is /delete-account.html, linked from Account details, Privacy Policy and Privacy Settings. The temporary published support contact is football96editz0@gmail.com, as approved by the owner on 2026-12-23. Confirm that the inbox receives and can reply to requests before launch; replace it with the branded mailbox when working.

## Release gate (off by default)
The API uses the existing /api/scores function. No new football API requests or separate Vercel function are added. Enable **only in Preview** first:
- Scope settings to the release branch. First create a fresh disposable account using a dedicated test mailbox with no existing Brevo contact. Set FS_DELETION_TEST_USER_ID to its verified Supabase UUID and FS_DELETION_TEST_EMAIL to that exact mailbox. Never use an existing customer or owner account. Redeploy after changing settings.
- Both identifiers must match the server-verified session in Preview. Missing or unknown VERCEL_ENV disables the feature. Production refuses test settings and stays disabled until the explicit release flags are configured separately.
- FS_ACCOUNT_DELETION_ENABLED=true
- FS_BREVO_DEDICATED=true (owner confirmed dedicated Football Stories Brevo workspace)
- Existing SUPABASE_SERVICE_ROLE_KEY and BREVO_API_KEY must be configured server-side.

Do not enable on Production yet. Verify the preview environment's Supabase and Brevo are safe for a disposable test account. The deletion UI asks for recent authentication (within 10 minutes, using the Supabase verified token's amr timestamps), matching email, exact DELETE confirmation and explicit acknowledgment of all Football Stories mail subscriptions being removed. It does not need a password for Google or Microsoft users. It validates the request origin and verified user, never trusts a supplied deletion target, deletes the Brevo contact first and then hard-deletes the Supabase Auth user and metadata. No real account has been deleted in this change.

If Brevo fails, the account remains intact; if Supabase fails after Brevo, the email contact may already be gone and retry is supported. Lost network responses are not reported as success. The endpoint clears session cookies on confirmed success and the browser clears the current account-specific favorites and profile hint on that device. Other devices may still have local caches; deleting the Auth user invalidates refresh sessions but already issued access JWTs can survive until expiry. Verify all app endpoints validate the user and that no direct client access persists.

## Before enabling
1. Inspect actual Supabase database schema, RLS policies, auth settings, storage buckets, logs/backups, and any references to auth.users. Source review found favorites, profile and email preferences stored as user metadata; it cannot confirm all live tables or objects. Confirm cascading deletion, or implement associated row/object cleanup before activation.
2. Review Brevo processing and retention (contact attributes and transactional email history), Redis delivery idempotency records (hashed email, TTL 28 days; test receipts 14 days), Vercel/Supabase logs and backups. Determine lawful, necessary retention and how to process other privacy requests. Verify provider agreements, controller identity, actual analytics and consent requirements, and international transfer disclosures before finalizing the policy. Draft policy is a source-based update, not a legal compliance certification.
3. The old Privacy Settings switches only displayed a save message, with no persistence or enforcement. The preview replaces them with accurate browser/account guidance. Implement real consent enforcement if optional analytics, advertising or third-party media require it. Audit all third-party media, fonts and analytics before launch.
4. Confirm abuse/rate-limit and email-confirmation settings. Email/password signup now defers the initial Brevo sync until an email-verified password session. The provider must report email confirmation required both at signup and when syncing; if auto-confirmation is enabled or settings cannot be verified, skip the initial contact write. The standalone newsletter subscription still accepts a submitted email; review verified opt-in and rate limiting before launch. The signup sync consumes its one-time intent before the Brevo write. If the email provider fails, users can set the actual newsletter preference from their account page.
5. Check published deletion resource and support inbox accessibility even when signed out. The fallback is a prefilled email subject, not a server-submitted request; the owner must monitor and respond to requests and verify identity without collecting passwords or sign-in codes.

## Test only with disposable accounts
- Run node --test tests/*.test.cjs (mock providers only).
- Preview gate off: deletion status returns enabled:false; direct action is unavailable; email request link is available.
- Test one disposable identity at a time after verifying the data inventory. Enable the branch-specific gate only after pinning that identity. For password and OAuth tests, use separate fresh accounts and redeploy between them. For each account, add favorites and opt into both email lists.
- Check expired session, stale authentication, wrong email, wrong confirmation, and cancel/back; none should delete anything.
- Complete one deliberate test deletion and confirm both Brevo contact and Supabase user/metadata are gone. Verify the signed-out state, other device session behavior, and no subsequent weekly mail; re-register same email if desired.
- Test partial failure on mocks or sandbox only; never simulate failures against a real user's contact or account.
- Validate on installed PWA and mobile browser; submit stable public URL in Play Console only after it works in production.

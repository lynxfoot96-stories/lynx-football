# Newsletter confirmation — release candidate
The standalone newsletter form keeps guest subscriptions and the current layout. A visitor explicitly opts in, receives one eight-digit code by email, and enters it on the same page. Until verified there is no Brevo contact/list update. Only the original email and preferences are written after verification; the confirm request cannot substitute another email or new preferences.

## Configuration
Reuse the existing server-only BREVO_API_KEY, BREVO_LIST_ID, BREVO_SENDER_EMAIL, optional BREVO_SENDER_NAME, and UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN. The Brevo sender must be verified and authorized to send transactional emails; no new template ID is needed. Production and preview must use the appropriate environment scopes. Do not copy secret values into documentation or change either football provider. The preview may use the same Brevo contact list as production: use only an explicitly controlled disposable email in live tests.

Pending payloads and keyed code digests reside in Redis for 15 minutes; the challenge is random, single-use, and atomically invalidated after five wrong guesses. Per-email and per-IP send budgets, a global hourly budget, and per-IP confirmation budgets fail closed if Redis is unavailable. Rate-limit counters use keyed identifiers and expire in at most one hour. No provider-level email blocklist is explicitly cleared. A failed provider update requires a new code. Confirmation does not guarantee delivery if an address remains blocked.

## Preview acceptance checklist
- [ ] Use a disposable address controlled by the owner; submit preferences and explicit consent. Verify the code reaches inbox or spam and Brevo has not created a new mailing contact yet.
- [ ] Confirm the code on the page. Verify only the intended email, list and selected attributes in Brevo.
- [ ] Revisit signed-in account preferences and verify newsletter/club-results independence.
- [ ] Verify opt-out remains effective and that signed-out guest can use the existing email privacy request process.
- [ ] Delete disposable contact after tests if requested. No production deployment until owner approves.

Mocked tests cover the email-only first step, origin/content-type/consent checks, limits, one-time confirmation (including concurrent requests), wrong codes, provider outages, and form state. Actual sender delivery, actual Upstash Lua execution, and real-device UI still require preview verification.

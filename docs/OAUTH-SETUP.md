# Football Stories — Google and Microsoft sign-in

The login and registration pages use a browser redirect through existing Supabase Auth. The existing email/password flow and HttpOnly fs_at/fs_rt session cookies are retained. The API still uses the existing /api/scores Vercel function (no additional function or football data subscription).

The buttons are displayed only when the corresponding provider is enabled by Supabase and the site's release gate is set. New social accounts are not automatically enrolled in Brevo mailing lists. They can opt in through account preferences. Existing preferences are not modified by social sign-in.

## Before activating the buttons
1. Confirm this is the Football Stories Supabase project used by the current Vercel deployment, **not** StudyFlow's project. Do not reuse another application's credentials.
2. Keep the existing Supabase Site URL and redirect settings; add this exact URL to Authentication > URL Configuration > Redirect URLs:
   `https://site-files-100.vercel.app/api/scores?action=oauth-callback`
   For testing, add the exact preview origin with the same path/query. Password recovery also requires the exact `/reset-password.html` URL for each origin used in testing and production. Add the final custom origin if the production domain changes; avoid broad wildcard patterns in production.
3. For Google, create a Web application OAuth client in Google Cloud, configure the OAuth consent screen/branding and test users, add the site's origin and the **Supabase callback URI** shown in the Google provider settings (typically https://<project-ref>.supabase.co/auth/v1/callback). Copy the client ID and secret directly into Supabase's Google provider settings.
4. For Microsoft, use an Azure account with an accessible Entra tenant where you have permission to register an application. A personal Hotmail login alone may not have a directory. Azure's free account signup can provide a Default Directory if eligible; identity/payment verification may be required. Do not enable paid services or upgrade without the owner. Register a Web application in Microsoft Entra with accounts in any organizational directory and personal Microsoft accounts. Use the same Supabase callback URI. Keep unverified email domains disallowed; configure the optional xms_edov and email claims as detailed in the Supabase Azure guide. Configure its client ID and secret in the Azure provider settings in Supabase, with the tenant URL https://login.microsoftonline.com/common for personal and organizational accounts. Supabase requests the email scope. The Microsoft client secret Value (not secret ID) belongs only in Supabase; record its expiry for rotation. Do not expose it in chat or source.
5. Update the account/privacy disclosures and verify provider settings before activation. Set `FS_OAUTH_GOOGLE_ENABLED=true` and/or `FS_OAUTH_MICROSOFT_ENABLED=true` in the intended Vercel environment, and deploy. First enable only in Preview, then Production when approved and tested. Keep credentials in the provider and Supabase dashboards — never GitHub or chat.
6. Both providers should return to the exact origin that initiated the flow. A provider with missing configuration remains hidden; email sign-in remains accessible. A new social account uses Supabase identity handling; do not assume automatic linking for every email identity combination until tested.

Official configuration guides:
- https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app
- https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account/
- https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- https://supabase.com/docs/guides/auth/social-sign-in/auth-azure
- https://supabase.com/docs/guides/auth/redirect-urls
- https://supabase.com/docs/guides/auth/sessions/pkce-flow

## Verification
Run `node --test tests/auth-oauth.test.cjs` from repository root (Node 18+). These are mock-based tests and do not prove actual provider configuration or Vercel redirect behavior. The authentication POST tests cover exact-origin restrictions, recovery responses and provider outages, logout, refresh-token renewal, and Following account isolation.

In the actual preview deployment using test accounts with long-lived mailboxes or owned aliases (see REGISTRATION-SECURITY.md):
- Both buttons appear only when explicitly enabled. Check mobile and desktop, both themes.
- Sign up on each provider; verify account page, /me session, and no mailing-list opt-in.
- Log out, log back in, cancel consent, return via browser Back, test expired/missing verifier, and verify safe redirect to Following. Test existing email-account linking without losing saved data.
- Verify email/password login, recovery, preferences, and cross-device Following synchronization.
- Repeat on installed Android and iPhone PWA (system browser transitions may behave differently); then on the final TWA before Play release.
- Verify policy and deletion requests before public rollout.

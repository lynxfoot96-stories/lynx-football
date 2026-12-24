# Football Stories — new-account protection

## What is enforced

- The existing server-side signup route rejects malformed email addresses and known throwaway mailbox domains (case-insensitive, exact domain or subdomain). It does not send the address to another service, and does not send a confirmation email or create a Brevo contact for a blocked signup.
- New password registrations require Supabase email confirmation. The route temporarily refuses new signups if email confirmation is off or its settings cannot be verified. No auto-confirmed signup session is issued to the browser. During normal operation, verification continues to use the existing Supabase email flow.
- A Supabase Before User Created hook protects the underlying Auth account-creation operation, including direct signup and new social accounts. Once switched on, it applies to both the preview and production because their Auth project is shared. It does not change existing accounts, sign-in or favorites. Keep the existing Auth email confirmation setting enabled.
- Common long-lived providers, custom/institutional domains, and legitimate email aliases remain eligible unless they actually match a domain on the blocklist. This isn't an allowlist of large providers. A denylist cannot catch all new temporary services, nor does email confirmation establish a person's real-world identity. A recipient must still prove control of their inbox. Review reported false positives and update the snapshot periodically.

## Activation

The function `public.fs_before_user_created(jsonb)` was installed and executed against synthetic allow/deny samples in the Football Stories Supabase project on 2026-12-24, with EXECUTE restricted to supabase_auth_admin (and function owner). No real user was created or modified by verification. Creating the function alone does not activate the hook.

Open the Football Stories project's Authentication > Hooks, choose Before User Created, select Postgres/SQL, schema public, function fs_before_user_created, then save. If there is a previously configured hook, do not overwrite it; inspect and combine policies instead. Confirm the hook is enabled. Confirm email verification remains on in the Email provider. If new account creation unexpectedly fails, disable the hook in the dashboard and investigate; don't disable email confirmation. Test ordinary and blocked registration on preview, existing email & Google login, and later Microsoft sign-in and signup. Use a test alias of a mailbox you own and confirm receipt. Do not send a verification email to someone else's address.

Official guide: https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook

## List provenance and refresh

Vendored file: `site-files/api/_lib/disposable-email-domains.json`.
Source: https://github.com/disposable-email-domains/disposable-email-domains/blob/main/disposable_email_blocklist.conf
Retrieved 2026-12-24, source Git blob SHA 80f82da8996d9ef74efb4b2017eec26877acf500.
12,717 distinct validated entries. The upstream list is dedicated to the public domain under CC0 1.0; license: https://github.com/disposable-email-domains/disposable-email-domains/blob/main/LICENSE.txt.

For updates, fetch and inspect the latest upstream list, validate domain formats, review known long-lived providers and legitimate alias domains against it, sort/deduplicate, regenerate the JSON file, update the source SHA/date/count and tests. Generate hook SQL from the same data:

```sh
node scripts/generate-registration-hook.cjs > /tmp/football-registration-hook.sql
node --test tests/*.test.cjs
```

Review and apply the generated SQL as a Supabase migration after approval (updating an enabled hook affects both environments), then verify the two copies have identical lists. The database function is a read-only security-invoker function without database table access, generated from the same snapshot. No paid disposable-email API or external lookup is needed.

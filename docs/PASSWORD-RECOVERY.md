# Password recovery — release candidate
The Forgot your password link now opens reset-password.html. The page asks for an email address, then an inbox verification code and matching new passwords. The backend verifies the code directly through Supabase Auth's recovery OTP endpoint; it never exposes the recovery session to the browser. After a successful password update it attempts a global logout and clears the site's login cookies. Supabase access JWTs on other devices may remain valid until expiry; the UI reports an unsuccessful session revocation.

## Provider setup (same Supabase project as production)
Supabase Dashboard → Authentication → Emails → Reset password (password recovery template). Before enabling the new flow, add the following HTML to the existing template. Leave the existing reset link in place so the old public website remains supported. The code and the link represent the same recovery request; each can only be used while still valid. Email security link scanners can consume the link, in which case request another code. Do not copy any actual code or password into the repository.

```html
<p>Enter this verification code on the Football Stories password reset page:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:5px;color:#6a2ad6">{{ .Token }}</p>
```

Preserve the existing `{{ .ConfirmationURL }}` link during preview testing. Only the Reset password template changes, not signup confirmation, Google OAuth, or SMTP settings. Ensure that the preview's exact reset-password.html address is allowed in Authentication → URL Configuration if testing the old reset link from the preview. The OTP method does not depend on a URL redirect.

The project has no account for the previously deleted test alias until it is created again. The password reset request deliberately does not disclose whether an address exists. Use a fresh verified disposable password account for end-to-end testing.

## Preview tests
- [ ] Create and verify disposable email/password account; confirm the code email arrives.
- [ ] Enter an invalid code; verify it fails without changing credentials.
- [ ] Enter the correct code and new matching passwords; confirm sign-in uses the new password and the previous password fails.
- [ ] Check the same artwork on Login, Signup, Reset password in light/dark mode during scrolling, desktop and mobile.
- [ ] Confirm the legacy reset link still works.
- [ ] Continue the direct account deletion test with the disposable account, not a real account.

Supabase docs: https://supabase.com/docs/guides/auth/auth-email-templates and https://supabase.com/docs/reference/swift/v3/auth-resetpasswordforemail.

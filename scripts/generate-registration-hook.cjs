'use strict';
// Generates the exact Supabase hook for the current vendored blocklist.
const domains = require('../site-files/api/_lib/disposable-email-domains.json');
const { TEMPORARY_EMAIL_MESSAGE } = require('../site-files/api/_lib/registration-email');
if (domains.length < 1000 || domains.some(d => !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(d))) {
  throw new Error('Invalid disposable email domain list');
}
const sql = `-- Football Stories before-user-created hook. It has no side effects.
-- Install first, test, then enable in Dashboard > Authentication > Hooks.
create or replace function public.fs_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $hook$
declare
  email_address text := lower(btrim(coalesce(event->'user'->>'email', '')));
  email_domain text;
  blocked_domains constant text[] := string_to_array($domains$${domains.join('\n')}$domains$, E'\\n');
begin
  if email_address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400,
      'message', 'A valid email address is required.'));
  end if;
  email_domain := split_part(email_address, '@', 2);
  -- Authentication providers normally supply canonical (ASCII/punycode) domains.
  -- Remove a trailing DNS dot so it cannot bypass an exact/suffix match.
  email_domain := rtrim(email_domain, '.');
  while strpos(email_domain, '.') > 0 loop
    if email_domain = any(blocked_domains) then
      return jsonb_build_object('error', jsonb_build_object('http_code', 400,
        'message', '${TEMPORARY_EMAIL_MESSAGE}'));
    end if;
    email_domain := substr(email_domain, strpos(email_domain, '.') + 1);
  end loop;
  return '{}'::jsonb;
end;
$hook$;
revoke all on function public.fs_before_user_created(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.fs_before_user_created(jsonb) to supabase_auth_admin;
`;
if (require.main === module) process.stdout.write(sql);
module.exports = sql;

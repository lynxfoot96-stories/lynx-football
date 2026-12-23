# Football Stories database access review

Reviewed the lynx project on 23 December 2026. This document contains a proposed transaction. Deploying the website does not run it.

## Findings

- The public schema has three tables. The cache contains data, has no row security, and grants both client roles read and write privileges. Repository search found no direct use of this table. Identify external clients and move any direct cache access to trusted backend code before rollout.
- The news SELECT policy currently allows all rows. No unpublished rows were present during the check. Preserve published reads and exclude drafts and rejected stories. The news backend and player backend use the server-side service role.
- Player row security is enabled with no client policies. This is appropriate for backend-only access. Remove redundant direct grants, including TRUNCATE, which row security does not cover.
- No application foreign keys to auth.users, custom triggers on auth.users, Storage buckets or objects were found. This supports the current metadata-based deletion design. The cache data column was not inspected for personal content. Verify external cache writers, Brevo cleanup and a disposable account end to end before enabling deletion.
- Supabase health reported no issues. Keep the unused players_search_idx pending actual workload measurements. Leaked password protection was disabled.

## Proposed access change

Capture existing grants and policies for rollback before applying. If the policy name or access model has changed, compare the live configuration again. Run as one transaction.

```sql
begin;
set local lock_timeout = '3s';
alter table public.api_cache enable row level security;
revoke all privileges on table public.api_cache, public.players from public, anon, authenticated;
alter policy "Allow public read access on news_articles" on public.news_articles
  using (status = 'published');
revoke insert, update, delete, truncate, references, trigger on table public.news_articles from public, anon, authenticated;
do $check$
declare
  client text;
  relation text;
begin
  foreach relation in array array['public.api_cache','public.players','public.news_articles'] loop
    if not (select relrowsecurity from pg_class where oid = relation::regclass) then
      raise exception 'Missing row security for %', relation;
    end if;
    foreach client in array array['anon','authenticated'] loop
      if has_table_privilege(client, relation, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or (relation <> 'public.news_articles' and has_table_privilege(client, relation, 'SELECT')) then
        raise exception 'Unexpected permissions for % on %', client, relation;
      end if;
      if relation = 'public.news_articles' and not has_table_privilege(client, relation, 'SELECT') then
        raise exception 'Missing news read access for %', client;
      end if;
    end loop;
    if not (has_table_privilege('service_role', relation, 'SELECT')
        and has_table_privilege('service_role', relation, 'INSERT')
        and has_table_privilege('service_role', relation, 'UPDATE')
        and has_table_privilege('service_role', relation, 'DELETE')) then
      raise exception 'Missing backend permissions for %', relation;
    end if;
  end loop;
end;
$check$;
commit;
```

## Verification

Recheck grants, policy predicates, and security advisors. Check that the normal site news and player endpoints still work, and that external cache jobs continue to run. Confirm client visibility with a disposable draft in an isolated test project. Retain the service role exclusively on the server. No data rows need to be removed.

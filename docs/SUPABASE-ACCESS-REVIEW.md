# Football Stories database access review

Reviewed the lynx project on 23 December 2026. The approved transaction below was applied to the live database on 23 December 2026. Deploying the website does not run it.

## Before the change

- The public schema has three tables. The cache contains data, has no row security, and grants both client roles read and write privileges. Repository search found no direct use of this table. Identify external clients and move any direct cache access to trusted backend code before rollout.
- The news SELECT policy currently allows all rows. No unpublished rows were present during the check. Preserve published reads and exclude drafts and rejected stories. The news backend and player backend use the server-side service role.
- Player row security is enabled with no client policies. This is appropriate for backend-only access. Remove redundant direct grants, including TRUNCATE, which row security does not cover.
- No application foreign keys to auth.users, custom triggers on auth.users, Storage buckets or objects were found. This supports the current metadata-based deletion design. The cache data column was not inspected for personal content. Verify external cache writers, Brevo cleanup and a disposable account end to end before enabling deletion.
- Supabase health reported no issues. Keep the unused players_search_idx pending actual workload measurements. Leaked password protection was disabled.

## Applied access change

Before the change both client roles held all table privileges on all three tables. Only api_cache had row security off. The news policy used the predicate true. The backend grants were preserved.

```sql
begin;
set local lock_timeout = '3s';
alter table public.api_cache enable row level security;
revoke all privileges on table public.api_cache, public.players from public, anon, authenticated;
alter policy "Allow public read access on news_articles" on public.news_articles
  using (status = 'published');
revoke insert, update, delete, truncate, references, trigger, maintain on table public.news_articles from public, anon, authenticated;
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
      if has_table_privilege(client, relation, 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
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

Read-only checks under both anon and authenticated confirmed no direct cache or player access and no news writes. Both could read published articles. The live policy predicate is status = 'published'. No unpublished records were present to test separately. The service role could read all three tables. The public compact news endpoint returned HTTP 200 with an article. The security advisor no longer reports disabled RLS. No account or content rows were changed.

External cache consumers and the player UI still need end-to-end checks. Account deletion and social login remain gated.

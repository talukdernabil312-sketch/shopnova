-- Gate all legacy app_metadata.role='admin' RLS paths through the immutable Owner identity.
-- Existing customer/seller policies remain permissive and unchanged; this restrictive
-- policy only blocks non-owner JWTs that carry the legacy admin claim.
do $migration$
declare r record;
begin
  for r in
    select distinct p.schemaname,p.tablename
    from pg_policies p
    join pg_class c on c.relname=p.tablename
    join pg_namespace n on n.oid=c.relnamespace and n.nspname=p.schemaname
    where p.schemaname='public'
      and c.relrowsecurity
      and (coalesce(p.qual,'') ilike '%app_metadata%'
        or coalesce(p.with_check,'') ilike '%app_metadata%')
  loop
    execute format('drop policy if exists %I on %I.%I','bazarika_legacy_admin_owner_gate',r.schemaname,r.tablename);
    execute format(
      'create policy %I on %I.%I as restrictive for all to authenticated using ((select private.bazarika_is_owner()) or coalesce((select auth.jwt()->''app_metadata''->>''role''),'''') <> ''admin'') with check ((select private.bazarika_is_owner()) or coalesce((select auth.jwt()->''app_metadata''->>''role''),'''') <> ''admin'')',
      'bazarika_legacy_admin_owner_gate',r.schemaname,r.tablename
    );
  end loop;
end;
$migration$;
-- Fix MFA RLS policy evaluation without granting authenticated users access
-- to auth.mfa_factors. The SECURITY DEFINER helper is intentionally kept
-- in the private schema and exposes only the enrolled-factor/AAL decision.

create or replace function private.bazarika_mfa_aal2_when_enrolled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select case
    when auth.uid() is null then false
    when exists (
      select 1
      from auth.mfa_factors f
      where f.user_id = auth.uid()
        and f.status = 'verified'::auth.factor_status
    )
    then coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    else true
  end;
$function$;

revoke all on function private.bazarika_mfa_aal2_when_enrolled() from public, anon;
grant execute on function private.bazarika_mfa_aal2_when_enrolled() to authenticated;

do $migration$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and policyname = 'bazarika_mfa_aal2_when_enrolled'
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    execute format(
      'create policy %I on %I.%I as restrictive for all to authenticated using ((select private.bazarika_mfa_aal2_when_enrolled())) with check ((select private.bazarika_mfa_aal2_when_enrolled()))',
      r.policyname, r.schemaname, r.tablename
    );
  end loop;
end;
$migration$;

create or replace function public.bazarika_owner_customer_identity_risk_overview(p_limit integer default 50)
returns jsonb language sql security invoker set search_path=''
as $$ select private.bazarika_owner_customer_identity_risk_overview(p_limit); $$;
revoke all on function public.bazarika_owner_customer_identity_risk_overview(integer) from public,anon;
grant execute on function public.bazarika_owner_customer_identity_risk_overview(integer) to authenticated;
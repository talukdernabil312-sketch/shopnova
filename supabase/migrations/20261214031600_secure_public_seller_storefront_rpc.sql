-- Public storefront access is column-limited and RLS-filtered.
-- Seller phone/contact fields remain private. The RPC is SECURITY INVOKER.

create or replace function public.bazarika_public_seller_store(p_seller_id uuid)
returns table(seller_id uuid, store_name text, description text)
language sql
stable
security invoker
set search_path = ''
as $function$
  select s.user_id, s.store_name, s.description
  from public.shopnova_sellers s
  where s.user_id = p_seller_id
    and s.status = 'approved'
  limit 1;
$function$;

revoke all on function public.bazarika_public_seller_store(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.bazarika_public_seller_store(uuid)
  to anon, authenticated, service_role;

revoke select on public.shopnova_sellers from anon, authenticated;
grant select (user_id, store_name, description, status)
  on public.shopnova_sellers to anon, authenticated;

drop policy if exists "ShopNova public approved seller storefront"
  on public.shopnova_sellers;
drop policy if exists "A.R.T approved seller storefront read"
  on public.shopnova_sellers;
drop policy if exists "A.R.T seller profile owner read or verified Owner"
  on public.shopnova_sellers;

create policy "A.R.T public approved seller storefront read"
  on public.shopnova_sellers
  for select to anon
  using (status = 'approved');

create policy "A.R.T approved or own seller profile read"
  on public.shopnova_sellers
  for select to authenticated
  using (
    status = 'approved'
    or user_id = (select auth.uid())
    or (
      (select auth.uid()) is not null
      and (select private.bazarika_is_owner())
      and (select private.bazarika_mfa_aal2_when_enrolled())
    )
  );

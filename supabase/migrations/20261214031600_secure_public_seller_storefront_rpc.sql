-- Keep seller storefront public without exposing private seller contact details.
-- The public RPC returns only the explicitly approved storefront fields and
-- executes with a fixed empty search_path. Direct table reads stay private.

create or replace function public.bazarika_public_seller_store(p_seller_id uuid)
returns table(seller_id uuid, store_name text, description text)
language sql
stable
security definer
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

drop policy if exists "ShopNova public approved seller storefront"
  on public.shopnova_sellers;

drop policy if exists "ShopNova public approved seller storefront" on public.shopnova_sellers;
create policy "ShopNova public approved seller storefront" on public.shopnova_sellers for select to anon using (status='approved');
grant select (user_id,store_name,description) on public.shopnova_sellers to anon;
create or replace function public.bazarika_public_seller_store(p_seller_id uuid)
returns table(seller_id uuid,store_name text,description text)
language sql stable security invoker set search_path to ''
as $function$
 select s.user_id,s.store_name,s.description from public.shopnova_sellers s where s.user_id=p_seller_id and s.status='approved' limit 1;
$function$;
revoke all on function public.bazarika_public_seller_store(uuid) from public;
grant execute on function public.bazarika_public_seller_store(uuid) to anon,authenticated;
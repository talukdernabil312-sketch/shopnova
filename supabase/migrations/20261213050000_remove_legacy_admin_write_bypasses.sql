-- Remove legacy app_metadata admin bypasses from product, report and support-ticket writes.
-- Owner writes use the verified Owner/MFA predicate; customers and sellers retain scoped workflows.
begin;
drop policy if exists "ShopNova product delete access" on public.products;
create policy "A.R.T product delete access" on public.products for delete to authenticated using (
  private.bazarika_is_owner()
  or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false)
);
drop policy if exists "ShopNova product insert access" on public.products;
create policy "A.R.T product insert access" on public.products for insert to authenticated with check (
  private.bazarika_is_owner()
  or (seller_id=(select auth.uid()) and is_active=false and is_featured=false and private.bazarika_seller_is_eligible((select auth.uid())))
);
drop policy if exists "ShopNova product update access" on public.products;
create policy "A.R.T product update access" on public.products for update to authenticated using (
  private.bazarika_is_owner()
  or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false)
) with check (
  private.bazarika_is_owner()
  or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false and is_featured=false)
);
drop policy if exists "ShopNova product report insert" on public.shopnova_product_reports;
create policy "A.R.T customer product report insert" on public.shopnova_product_reports for insert to authenticated with check (
  user_id=(select auth.uid()) and status='pending' and admin_note is null
  and exists(select 1 from public.products p where p.id=shopnova_product_reports.product_id and p.is_active=true)
);
drop policy if exists "ShopNova support ticket insert" on public.shopnova_support_tickets;
create policy "A.R.T customer support ticket insert" on public.shopnova_support_tickets for insert to authenticated with check (
  user_id=(select auth.uid()) and status='open' and admin_reply is null
  and length(trim(subject)) between 4 and 140
  and length(trim(category)) between 2 and 60
  and length(trim(message)) between 10 and 4000
);
commit;

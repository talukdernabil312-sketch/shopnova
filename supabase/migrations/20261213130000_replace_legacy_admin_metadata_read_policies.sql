-- Replace legacy admin metadata authorization with the verified Owner predicate.
-- Related-party visibility is preserved for customers and sellers.

drop policy if exists "Fulfillment audit visible to related parties" on public.shopnova_seller_fulfillment_audit;
create policy "A.R.T fulfillment audit visible to related parties or verified Owner"
on public.shopnova_seller_fulfillment_audit
for select
to authenticated
using (
  seller_id = (select auth.uid())
  or exists (
    select 1
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.id = shopnova_seller_fulfillment_audit.order_item_id
      and o.user_id = (select auth.uid())
  )
  or private.bazarika_is_owner()
);

drop policy if exists "ShopNova address read" on public.addresses;
create policy "A.R.T address read own or verified Owner" on public.addresses for select to authenticated using (user_id=(select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "account deletion owner or admin read" on public.bazarika_account_deletion_requests;
create policy "A.R.T account deletion read own or verified Owner" on public.bazarika_account_deletion_requests for select to authenticated using (user_id=(select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "ShopNova category read" on public.categories;
create policy "A.R.T category read active or verified Owner" on public.categories for select to anon,authenticated using (is_active or (select private.bazarika_is_owner()));

drop policy if exists "Users read own profile" on public.profiles;
create policy "A.R.T profile read own or verified Owner" on public.profiles for select to authenticated using (id=(select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "ShopNova review read" on public.reviews;
create policy "A.R.T review read published own or verified Owner" on public.reviews for select to anon,authenticated using (is_published or user_id=(select auth.uid()) or (select private.bazarika_is_owner()));

drop policy if exists "Customers read own coupon redemptions" on public.shopnova_coupon_redemptions;
create policy "A.R.T coupon redemptions read own or verified Owner" on public.shopnova_coupon_redemptions for select to authenticated using (user_id=(select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "seller kyc history owner or admin read" on public.shopnova_seller_kyc_history;
create policy "A.R.T seller KYC history read own or verified Owner" on public.shopnova_seller_kyc_history for select to authenticated using (user_id=(select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "ShopNova support ticket read" on public.shopnova_support_tickets;
create policy "A.R.T support ticket read own or verified Owner" on public.shopnova_support_tickets for select to authenticated using (user_id=(select auth.uid()) or private.bazarika_is_owner());

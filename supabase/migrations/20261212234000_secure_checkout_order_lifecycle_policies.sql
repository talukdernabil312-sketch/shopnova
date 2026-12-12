-- Tighten checkout/order lifecycle policies: no direct order-item writes,
-- and all Owner administrative coupon/order access requires the canonical
-- Owner check (which also enforces MFA when enrolled).

drop policy if exists "ShopNova admin order item delete" on public.order_items;
drop policy if exists "ShopNova admin order item insert" on public.order_items;
drop policy if exists "ShopNova admin order item update" on public.order_items;
revoke insert, update, delete on public.order_items from anon, authenticated;

drop policy if exists "ShopNova order item read" on public.order_items;
create policy "A.R.T order item read" on public.order_items for select to authenticated using (
  private.bazarika_is_owner()
  or seller_id = auth.uid()
  or exists (select 1 from public.orders o where o.id=order_items.order_id and o.user_id=auth.uid())
);

drop policy if exists "ShopNova coupon admin delete" on public.coupons;
drop policy if exists "ShopNova coupon admin insert" on public.coupons;
drop policy if exists "ShopNova coupon admin update" on public.coupons;
drop policy if exists "ShopNova coupon read" on public.coupons;
create policy "A.R.T coupon read" on public.coupons for select to authenticated using (
  (is_active and (starts_at is null or starts_at<=now()) and (expires_at is null or expires_at>now()))
  or private.bazarika_is_owner()
);
create policy "A.R.T Owner MFA coupon delete" on public.coupons for delete to authenticated using (private.bazarika_is_owner());
create policy "A.R.T Owner MFA coupon insert" on public.coupons for insert to authenticated with check (private.bazarika_is_owner());
create policy "A.R.T Owner MFA coupon update" on public.coupons for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());
revoke all on public.coupons from anon;

drop policy if exists "Admins manage coupons" on public.shopnova_coupons;
create policy "A.R.T Owner MFA manage coupons" on public.shopnova_coupons for all to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova cancellation admin delete" on public.shopnova_order_cancellation_requests;
revoke delete on public.shopnova_order_cancellation_requests from anon, authenticated;
drop policy if exists "ShopNova cancellation admin update" on public.shopnova_order_cancellation_requests;
create policy "A.R.T Owner MFA cancellation review" on public.shopnova_order_cancellation_requests for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova cancellation request read" on public.shopnova_order_cancellation_requests;
create policy "A.R.T cancellation request read" on public.shopnova_order_cancellation_requests for select to authenticated using (
  private.bazarika_is_owner() or customer_id=auth.uid()
);

drop policy if exists "ShopNova cancellation request insert" on public.shopnova_order_cancellation_requests;
create policy "A.R.T customer cancellation request insert" on public.shopnova_order_cancellation_requests for insert to authenticated with check (
  customer_id=auth.uid()
  and status='pending'
  and reviewed_by is null
  and reviewed_at is null
  and exists (
    select 1 from public.orders o
    where o.id=shopnova_order_cancellation_requests.order_id
      and o.user_id=auth.uid()
      and o.status in ('pending','confirmed')
  )
);

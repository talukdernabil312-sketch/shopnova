-- Enforce multi-vendor order data isolation.
-- Remove broad conditional-MFA ALL policies: when a user has no verified MFA
-- factor, the helper returns true and such policies accidentally widened reads.
-- Customers see their own orders; sellers see only their own line items and
-- fulfillment records; only the verified Owner can see cross-account records.

drop policy if exists bazarika_mfa_aal2_when_enrolled on public.orders;
drop policy if exists bazarika_mfa_aal2_when_enrolled on public.order_items;
drop policy if exists bazarika_mfa_aal2_when_enrolled on public.shopnova_seller_fulfillments;

drop policy if exists "ShopNova customer and owner order visibility" on public.orders;
create policy "A.R.T customer or verified Owner order read"
on public.orders for select to authenticated
using (user_id = (select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "A.R.T order item read" on public.order_items;
create policy "A.R.T customer seller or Owner order item read"
on public.order_items for select to authenticated
using (
  seller_id = (select auth.uid())
  or private.bazarika_is_owner()
  or exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.user_id = (select auth.uid())
  )
);

drop policy if exists "ShopNova fulfillment read" on public.shopnova_seller_fulfillments;
create policy "A.R.T customer seller or Owner fulfillment read"
on public.shopnova_seller_fulfillments for select to authenticated
using (
  seller_id = (select auth.uid())
  or private.bazarika_is_owner()
  or exists (
    select 1 from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.id = shopnova_seller_fulfillments.order_item_id
      and o.user_id = (select auth.uid())
  )
);

drop policy if exists "ShopNova shipment read" on public.shopnova_shipments;
create policy "A.R.T customer or verified Owner shipment read"
on public.shopnova_shipments for select to authenticated
using (
  private.bazarika_is_owner()
  or exists (
    select 1 from public.orders o
    where o.id = shopnova_shipments.order_id
      and o.user_id = (select auth.uid())
  )
);

-- A.R.T order cancellation, return/refund, and delivery dispute access isolation.
-- Remove conditional MFA ALL policies: permissive policies OR together and the
-- helper intentionally allows AAL1 when no verified MFA factor is enrolled.
-- Privileged reads are now gated by the verified Owner helper.

drop policy if exists bazarika_mfa_aal2_when_enrolled on public.payments;
drop policy if exists "ShopNova payment read" on public.payments;
create policy "A.R.T customer or verified Owner payment read"
on public.payments for select to authenticated
using (
  private.bazarika_is_owner()
  or exists (
    select 1 from public.orders o
    where o.id = payments.order_id and o.user_id = (select auth.uid())
  )
);

drop policy if exists bazarika_mfa_aal2_when_enrolled on public.shopnova_return_requests;
drop policy if exists "ShopNova return request visibility" on public.shopnova_return_requests;
create policy "A.R.T customer or verified Owner return request read"
on public.shopnova_return_requests for select to authenticated
using (user_id = (select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "Customer delivery events visible to related parties" on public.shopnova_customer_delivery_events;
create policy "A.R.T customer seller or verified Owner delivery event read"
on public.shopnova_customer_delivery_events for select to authenticated
using (
  customer_id = (select auth.uid())
  or private.bazarika_is_owner()
  or exists (
    select 1 from public.order_items oi
    where oi.order_id = shopnova_customer_delivery_events.order_id
      and oi.seller_id = (select auth.uid())
  )
);

drop policy if exists "ShopNova order history read" on public.shopnova_order_status_history;
create policy "A.R.T customer seller or verified Owner order history read"
on public.shopnova_order_status_history for select to authenticated
using (
  private.bazarika_is_owner()
  or exists (
    select 1 from public.orders o
    where o.id = shopnova_order_status_history.order_id
      and o.user_id = (select auth.uid())
  )
  or exists (
    select 1 from public.order_items oi
    where oi.order_id = shopnova_order_status_history.order_id
      and oi.seller_id = (select auth.uid())
  )
);

drop policy if exists "Return audit visible to owner or admin" on public.shopnova_return_request_audit;
create policy "A.R.T customer or verified Owner return audit read"
on public.shopnova_return_request_audit for select to authenticated
using (private.bazarika_is_owner() or customer_id = (select auth.uid()));

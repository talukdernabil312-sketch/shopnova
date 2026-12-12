-- Tighten customer notification, seller KYC, and seller administration access.

-- A user may only mark their own notification read; notification content,
-- ownership, type, related record and timestamp remain server-controlled.
revoke update on public.shopnova_notifications from authenticated, anon;
grant update (is_read) on public.shopnova_notifications to authenticated;

drop policy if exists "seller kyc admin update" on public.shopnova_seller_kyc;
create policy "A.R.T Owner MFA seller KYC review" on public.shopnova_seller_kyc
for update to authenticated
using (private.bazarika_is_owner())
with check (private.bazarika_is_owner());

drop policy if exists "ShopNova admin seller delete" on public.shopnova_sellers;
create policy "A.R.T Owner MFA seller delete" on public.shopnova_sellers
for delete to authenticated using (private.bazarika_is_owner());

drop policy if exists "ShopNova admin seller update" on public.shopnova_sellers;
create policy "A.R.T Owner MFA seller update" on public.shopnova_sellers
for update to authenticated
using (private.bazarika_is_owner())
with check (private.bazarika_is_owner());

drop policy if exists "ShopNova seller application" on public.shopnova_sellers;
create policy "A.R.T seller application" on public.shopnova_sellers
for insert to authenticated
with check ((user_id=auth.uid() and status='pending') or private.bazarika_is_owner());

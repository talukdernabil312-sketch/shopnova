-- Require a verified MFA/AAL2 session for privileged Owner catalog, promotion,
-- store-setting and product-image management. Public active catalog visibility
-- and eligible sellers' own product workflows remain available.
drop policy if exists "A.R.T Owner MFA store settings management" on public.store_settings;
create policy "A.R.T Owner MFA store settings management" on public.store_settings
for all to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));

drop policy if exists "A.R.T Owner MFA manage coupons" on public.shopnova_coupons;
create policy "A.R.T Owner MFA manage coupons" on public.shopnova_coupons
for all to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));

drop policy if exists "A.R.T Owner MFA category delete" on public.categories;
create policy "A.R.T Owner MFA category delete" on public.categories for delete to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T Owner MFA category insert" on public.categories;
create policy "A.R.T Owner MFA category insert" on public.categories for insert to authenticated
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T Owner MFA category update" on public.categories;
create policy "A.R.T Owner MFA category update" on public.categories for update to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T category read active or verified Owner" on public.categories;
create policy "A.R.T category read active or verified Owner" on public.categories for select to anon, authenticated
using (is_active or ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled())));

drop policy if exists "A.R.T Owner MFA coupon delete" on public.coupons;
create policy "A.R.T Owner MFA coupon delete" on public.coupons for delete to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T Owner MFA coupon insert" on public.coupons;
create policy "A.R.T Owner MFA coupon insert" on public.coupons for insert to authenticated
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T Owner MFA coupon update" on public.coupons;
create policy "A.R.T Owner MFA coupon update" on public.coupons for update to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
with check ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T coupon read" on public.coupons;
create policy "A.R.T coupon read" on public.coupons for select to anon, authenticated
using (((is_active and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now()))
) or ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled())));

drop policy if exists "A.R.T product delete access" on public.products;
create policy "A.R.T product delete access" on public.products for delete to authenticated
using (((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false));
drop policy if exists "A.R.T product insert access" on public.products;
create policy "A.R.T product insert access" on public.products for insert to authenticated
with check (((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
or (seller_id=(select auth.uid()) and is_active=false and is_featured=false and private.bazarika_seller_is_eligible((select auth.uid()))));
drop policy if exists "A.R.T product update access" on public.products;
create policy "A.R.T product update access" on public.products for update to authenticated
using (((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false))
with check (((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
or (seller_id=(select auth.uid()) and private.bazarika_seller_is_eligible((select auth.uid())) and is_active=false and is_featured=false));
drop policy if exists "A.R.T product read access" on public.products;
create policy "A.R.T product read access" on public.products for select to anon, authenticated
using ((is_active and (seller_id is null or private.bazarika_seller_is_eligible(seller_id)))
or ((select auth.uid()) is not null and seller_id=(select auth.uid()))
or ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled())));

drop policy if exists "A.R.T Owner MFA review delete" on public.reviews;
create policy "A.R.T Owner MFA review delete" on public.reviews for delete to authenticated
using ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T review read published own or verified Owner" on public.reviews;
create policy "A.R.T review read published own or verified Owner" on public.reviews for select to anon, authenticated
using (is_published or user_id=(select auth.uid()) or ((select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled())));

drop policy if exists "A.R.T owner deletes product images" on storage.objects;
create policy "A.R.T owner deletes product images" on storage.objects for delete to authenticated
using (bucket_id='shopnova-products' and (select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T owner updates product images" on storage.objects;
create policy "A.R.T owner updates product images" on storage.objects for update to authenticated
using (bucket_id='shopnova-products' and (select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()))
with check (bucket_id='shopnova-products' and (select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));
drop policy if exists "A.R.T owner uploads product images" on storage.objects;
create policy "A.R.T owner uploads product images" on storage.objects for insert to authenticated
with check (bucket_id='shopnova-products' and (select auth.uid()) is not null and (select private.bazarika_is_owner()) and (select private.bazarika_mfa_aal2_when_enrolled()));

-- Tighten Owner-only MFA gates for privileged marketplace operations.
-- Payment rows and order status history are server-managed; browser roles cannot mutate them.
begin;

drop policy if exists "ShopNova payment admin delete" on public.payments;
drop policy if exists "ShopNova payment admin insert" on public.payments;
drop policy if exists "ShopNova payment admin update" on public.payments;
revoke insert, update, delete on public.payments from anon, authenticated;

drop policy if exists "ShopNova category admin delete" on public.categories;
drop policy if exists "ShopNova category admin insert" on public.categories;
drop policy if exists "ShopNova category admin update" on public.categories;
create policy "A.R.T Owner MFA category delete" on public.categories for delete to authenticated using (private.bazarika_is_owner());
create policy "A.R.T Owner MFA category insert" on public.categories for insert to authenticated with check (private.bazarika_is_owner());
create policy "A.R.T Owner MFA category update" on public.categories for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "Admins manage delivery zones" on public.shopnova_delivery_zones;
create policy "A.R.T Owner MFA delivery zone management" on public.shopnova_delivery_zones for all to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "A.R.T Owner MFA store settings management" on public.store_settings for all to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova support ticket admin update" on public.shopnova_support_tickets;
create policy "A.R.T Owner MFA support ticket review" on public.shopnova_support_tickets for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "account deletion admin update" on public.bazarika_account_deletion_requests;
create policy "A.R.T Owner MFA account deletion review" on public.bazarika_account_deletion_requests for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova shipment admin delete" on public.shopnova_shipments;
drop policy if exists "ShopNova shipment admin insert" on public.shopnova_shipments;
drop policy if exists "ShopNova shipment admin update" on public.shopnova_shipments;
create policy "A.R.T Owner MFA shipment delete" on public.shopnova_shipments for delete to authenticated using (private.bazarika_is_owner());
create policy "A.R.T Owner MFA shipment insert" on public.shopnova_shipments for insert to authenticated with check (private.bazarika_is_owner());
create policy "A.R.T Owner MFA shipment update" on public.shopnova_shipments for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "Admins insert order status history" on public.shopnova_order_status_history;
revoke insert on public.shopnova_order_status_history from anon, authenticated;

drop policy if exists "ShopNova product report admin delete" on public.shopnova_product_reports;
drop policy if exists "ShopNova product report admin update" on public.shopnova_product_reports;
create policy "A.R.T Owner MFA product report delete" on public.shopnova_product_reports for delete to authenticated using (private.bazarika_is_owner());
create policy "A.R.T Owner MFA product report update" on public.shopnova_product_reports for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova product review admin delete" on public.shopnova_product_reviews;
drop policy if exists "ShopNova product review admin insert" on public.shopnova_product_reviews;
drop policy if exists "ShopNova product review admin update" on public.shopnova_product_reviews;
create policy "A.R.T Owner MFA product review delete" on public.shopnova_product_reviews for delete to authenticated using (private.bazarika_is_owner());
create policy "A.R.T Owner MFA product review insert" on public.shopnova_product_reviews for insert to authenticated with check (private.bazarika_is_owner());
create policy "A.R.T Owner MFA product review update" on public.shopnova_product_reviews for update to authenticated using (private.bazarika_is_owner()) with check (private.bazarika_is_owner());

drop policy if exists "ShopNova review admin delete" on public.reviews;
create policy "A.R.T Owner MFA review delete" on public.reviews for delete to authenticated using (private.bazarika_is_owner());
drop policy if exists "ShopNova review insert" on public.reviews;
create policy "A.R.T customer review insert" on public.reviews for insert to authenticated with check (user_id = auth.uid() and is_published = false);
drop policy if exists "ShopNova review update" on public.reviews;
create policy "A.R.T customer unpublished review update" on public.reviews for update to authenticated using (user_id = auth.uid() and not is_published) with check (user_id = auth.uid() and not is_published);

commit;

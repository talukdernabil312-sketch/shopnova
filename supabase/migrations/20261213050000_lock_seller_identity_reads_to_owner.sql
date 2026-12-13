-- Remove legacy admin-role read bypasses and broad MFA policies.
-- Seller KYC and seller profile reads are limited to the subject user or the configured Owner gate.
drop policy if exists "bazarika_mfa_aal2_when_enrolled" on public.shopnova_seller_kyc;
drop policy if exists "bazarika_mfa_aal2_when_enrolled" on public.shopnova_sellers;
drop policy if exists "seller kyc owner read or admin" on public.shopnova_seller_kyc;
drop policy if exists "ShopNova seller profile read" on public.shopnova_sellers;

create policy "A.R.T seller KYC owner read or verified Owner"
on public.shopnova_seller_kyc
for select to authenticated
using (user_id = (select auth.uid()) or private.bazarika_is_owner());

create policy "A.R.T seller profile owner read or verified Owner"
on public.shopnova_sellers
for select to authenticated
using (user_id = (select auth.uid()) or private.bazarika_is_owner());

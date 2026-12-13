-- Align sensitive product-report moderation and coupon-redemption reads with verified Owner MFA.
drop policy if exists "A.R.T Owner MFA product report delete" on public.shopnova_product_reports;
create policy "A.R.T Owner MFA product report delete"
on public.shopnova_product_reports
for delete
to authenticated
using (
  (select auth.uid()) is not null
  and (select private.bazarika_is_owner())
  and (select private.bazarika_mfa_aal2_when_enrolled())
);

drop policy if exists "A.R.T Owner MFA product report update" on public.shopnova_product_reports;
create policy "A.R.T Owner MFA product report update"
on public.shopnova_product_reports
for update
to authenticated
using (
  (select auth.uid()) is not null
  and (select private.bazarika_is_owner())
  and (select private.bazarika_mfa_aal2_when_enrolled())
)
with check (
  (select auth.uid()) is not null
  and (select private.bazarika_is_owner())
  and (select private.bazarika_mfa_aal2_when_enrolled())
);

drop policy if exists "A.R.T coupon redemptions read own or verified Owner" on public.shopnova_coupon_redemptions;
create policy "A.R.T coupon redemptions read own or verified Owner"
on public.shopnova_coupon_redemptions
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (
    (select auth.uid()) is not null
    and (select private.bazarika_is_owner())
    and (select private.bazarika_mfa_aal2_when_enrolled())
  )
);

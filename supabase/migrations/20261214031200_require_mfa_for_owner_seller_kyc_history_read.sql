-- Require Owner MFA/AAL2 to read historical seller KYC evidence.
-- Sellers retain access only to their own KYC history.
drop policy if exists "A.R.T seller KYC history read own or verified Owner" on public.shopnova_seller_kyc_history;

create policy "A.R.T seller KYC history read own or verified Owner"
on public.shopnova_seller_kyc_history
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

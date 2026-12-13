-- Require Owner MFA/AAL2 to read payout audit history.
-- Sellers retain access only to audit rows belonging to their own seller account.
drop policy if exists "A.R.T seller own or verified Owner payout audit read" on public.shopnova_payout_audit;

create policy "A.R.T seller own or verified Owner payout audit read"
on public.shopnova_payout_audit
for select
to authenticated
using (
  seller_id = (select auth.uid())
  or (
    (select auth.uid()) is not null
    and (select private.bazarika_is_owner())
    and (select private.bazarika_mfa_aal2_when_enrolled())
  )
);

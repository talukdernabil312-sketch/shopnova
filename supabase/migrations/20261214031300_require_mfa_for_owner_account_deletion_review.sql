-- Require verified Owner MFA/AAL2 for account-deletion request review and Owner visibility.
-- Customers retain read access to their own deletion requests.
drop policy if exists "A.R.T Owner MFA account deletion review" on public.bazarika_account_deletion_requests;
create policy "A.R.T Owner MFA account deletion review"
on public.bazarika_account_deletion_requests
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

drop policy if exists "A.R.T account deletion read own or verified Owner" on public.bazarika_account_deletion_requests;
create policy "A.R.T account deletion read own or verified Owner"
on public.bazarika_account_deletion_requests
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

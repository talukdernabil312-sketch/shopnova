-- A.R.T seller payout visibility isolation.
-- Legacy app_metadata.role='admin' is not a verified Owner authorization
-- check. Keep each seller restricted to their own payout request/audit rows.

drop policy if exists "Sellers read own payout requests" on public.shopnova_payout_requests;
create policy "A.R.T seller own or verified Owner payout read"
on public.shopnova_payout_requests for select to authenticated
using (seller_id = (select auth.uid()) or private.bazarika_is_owner());

drop policy if exists "Payout audit visible to owner or admin" on public.shopnova_payout_audit;
create policy "A.R.T seller own or verified Owner payout audit read"
on public.shopnova_payout_audit for select to authenticated
using (seller_id = (select auth.uid()) or private.bazarika_is_owner());

-- Browser clients may create their own pending request and read permitted rows,
-- but cannot directly change or delete any payout or audit record.
revoke all on public.shopnova_payout_audit from anon, authenticated;
grant select on public.shopnova_payout_audit to authenticated;
revoke insert, update, delete on public.shopnova_payout_audit from anon, authenticated;

revoke all on public.shopnova_payout_requests from anon;
revoke insert, update, delete on public.shopnova_payout_requests from anon, authenticated;
grant select, insert on public.shopnova_payout_requests to authenticated;

-- Financial ledger remains private, RLS-protected, and immutable to clients.

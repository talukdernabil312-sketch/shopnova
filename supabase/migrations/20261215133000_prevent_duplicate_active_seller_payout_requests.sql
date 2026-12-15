-- Permit at most one active payout request per seller.
-- Paid and rejected requests remain in history and do not block a later request.
create unique index if not exists shopnova_one_active_payout_per_seller
  on public.shopnova_payout_requests (seller_id)
  where status in ('pending','approved');
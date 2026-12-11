create unique index if not exists payments_one_pending_sslcommerz_per_order_idx
  on public.payments (order_id)
  where provider = 'sslcommerz' and status = 'pending';

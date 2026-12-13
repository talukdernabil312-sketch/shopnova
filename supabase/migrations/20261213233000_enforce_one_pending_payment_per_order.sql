CREATE UNIQUE INDEX IF NOT EXISTS payments_one_pending_per_order_idx
ON public.payments (order_id)
WHERE status = 'pending';

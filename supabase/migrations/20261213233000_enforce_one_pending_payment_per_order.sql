-- The baseline payment migration already creates
-- payments_one_pending_per_order_uidx on (order_id) WHERE status = 'pending'.
-- Create a fallback only if that equivalent protection is absent.
DO $$
BEGIN
  IF to_regclass('public.payments_one_pending_per_order_uidx') IS NULL
     AND to_regclass('public.payments_one_pending_per_order_idx') IS NULL THEN
    CREATE UNIQUE INDEX payments_one_pending_per_order_idx
      ON public.payments (order_id)
      WHERE status = 'pending';
  END IF;
END
$$;

-- Automatically expire abandoned hosted checkout sessions after 30 minutes.
-- Late provider-verified success remains recoverable through
-- private.bazarika_settle_verified_payment().

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION private.bazarika_expire_stale_payment_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_reset_orders integer := 0;
BEGIN
  WITH expired_payments AS (
    UPDATE public.payments
    SET status='failed',
        updated_at=pg_catalog.now(),
        metadata=COALESCE(metadata,'{}'::jsonb) ||
          jsonb_build_object(
            'expired_session',true,
            'expired_at',pg_catalog.now(),
            'expiry_reason','checkout_timeout_30m'
          )
    WHERE status='pending'
      AND created_at <= pg_catalog.now() - interval '30 minutes'
    RETURNING order_id
  )
  UPDATE public.orders o
  SET payment_status='unpaid',
      updated_at=pg_catalog.now()
  WHERE o.status='pending'
    AND o.payment_status='pending'
    AND EXISTS (SELECT 1 FROM expired_payments ep WHERE ep.order_id=o.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.payments p
      WHERE p.order_id=o.id AND p.status='pending'
    );

  GET DIAGNOSTICS v_reset_orders = ROW_COUNT;
  RETURN v_reset_orders;
END;
$function$;

REVOKE ALL ON FUNCTION private.bazarika_expire_stale_payment_sessions() FROM PUBLIC, anon, authenticated, service_role;

DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname='bazarika-expire-stale-payment-sessions';

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'bazarika-expire-stale-payment-sessions',
    '*/5 * * * *',
    'SELECT private.bazarika_expire_stale_payment_sessions();'
  );
END;
$schedule$;

-- Recover provider-verified late payment success after local checkout expiry.
-- The gateway validation remains mandatory in the Edge Functions; this RPC is service-role only.

CREATE OR REPLACE FUNCTION private.bazarika_settle_verified_payment(
  p_payment_id uuid,
  p_provider text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_previous_status text;
BEGIN
  IF p_payment_id IS NULL OR p_provider NOT IN ('sslcommerz','moneybag') THEN
    RAISE EXCEPTION 'Invalid payment settlement request' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id AND provider = p_provider
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment record not found' USING ERRCODE='P0002';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_payment.order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Linked order not found' USING ERRCODE='P0002';
  END IF;

  IF v_payment.amount IS DISTINCT FROM v_order.total_amount THEN
    RAISE EXCEPTION 'Payment amount does not match order total' USING ERRCODE='23514';
  END IF;

  IF v_payment.status = 'successful' AND v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object('success',true,'already_settled',true,'order_id',v_order.id);
  END IF;

  -- A provider-verified late success may recover a locally expired/failed session.
  IF v_payment.status NOT IN ('pending','failed') THEN
    RAISE EXCEPTION 'Payment is not in a recoverable state' USING ERRCODE='55000';
  END IF;

  IF v_order.status <> 'pending' OR v_order.payment_status NOT IN ('unpaid','pending') THEN
    RAISE EXCEPTION 'Order is not eligible for payment settlement' USING ERRCODE='55000';
  END IF;

  v_previous_status := v_payment.status;

  -- If a late verified attempt wins, close any newer pending attempt atomically.
  UPDATE public.payments
  SET status='failed',
      updated_at=pg_catalog.now(),
      metadata=COALESCE(metadata,'{}'::jsonb) ||
        jsonb_build_object('superseded_by_verified_payment_id',v_payment.id,
                           'superseded_at',pg_catalog.now())
  WHERE order_id=v_order.id
    AND id<>v_payment.id
    AND status='pending';

  UPDATE public.payments
  SET status='successful',
      paid_at=pg_catalog.now(),
      updated_at=pg_catalog.now(),
      metadata=COALESCE(metadata,'{}'::jsonb) ||
        COALESCE(p_metadata,'{}'::jsonb) ||
        jsonb_build_object('recovered_from_failed_session',v_previous_status='failed')
  WHERE id=v_payment.id;

  UPDATE public.orders
  SET payment_method=p_provider,
      payment_status='paid',
      updated_at=pg_catalog.now()
  WHERE id=v_order.id;

  RETURN jsonb_build_object(
    'success',true,
    'already_settled',false,
    'recovered_from_failed_session',v_previous_status='failed',
    'order_id',v_order.id
  );
END;
$function$;

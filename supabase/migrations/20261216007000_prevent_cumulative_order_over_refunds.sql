-- Prevent cumulative refunds across multiple return requests from exceeding the order total.
CREATE OR REPLACE FUNCTION private.shopnova_admin_review_return_request(
  p_request_id uuid,
  p_new_status text,
  p_refund_amount numeric DEFAULT NULL,
  p_refund_reference text DEFAULT NULL,
  p_admin_note text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_request public.shopnova_return_requests%rowtype;
  v_total numeric(12,2);
  v_refund numeric(12,2);
  v_cumulative_refund numeric(12,2);
  v_prior_refunds numeric(12,2);
  v_order_fully_refunded boolean := false;
  v_allowed boolean := false;
BEGIN
  IF auth.uid() IS NULL OR NOT private.bazarika_is_owner() THEN RAISE EXCEPTION 'Admin permission required' USING errcode='42501'; END IF;
  IF NOT private.bazarika_mfa_aal2_when_enrolled() THEN RAISE EXCEPTION 'Additional MFA verification required' USING errcode='42501'; END IF;
  IF p_new_status IS NULL OR p_new_status NOT IN ('approved','rejected','received','refunded') THEN RAISE EXCEPTION 'Invalid return request status' USING errcode='22023'; END IF;
  IF p_admin_note IS NOT NULL AND length(p_admin_note)>1500 THEN RAISE EXCEPTION 'Admin note is too long'; END IF;
  SELECT * INTO v_request FROM public.shopnova_return_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Return request not found' USING errcode='P0002'; END IF;
  SELECT total_amount INTO v_total FROM public.orders WHERE id=v_request.order_id FOR UPDATE;
  IF v_total IS NULL THEN RAISE EXCEPTION 'Related order not found'; END IF;
  v_allowed := CASE v_request.status WHEN 'requested' THEN p_new_status IN ('approved','rejected') WHEN 'approved' THEN p_new_status IN ('received','rejected') WHEN 'received' THEN p_new_status='refunded' ELSE false END;
  IF NOT v_allowed THEN RAISE EXCEPTION 'Invalid return request transition: % -> %',v_request.status,p_new_status USING errcode='22023'; END IF;
  IF p_new_status='refunded' THEN
    IF p_refund_amount IS NULL OR p_refund_amount<=0 OR p_refund_amount>v_total THEN RAISE EXCEPTION 'Refund amount must be greater than zero and no more than the order total' USING errcode='22023'; END IF;
    v_refund:=round(p_refund_amount,2);
    IF v_refund<=0 THEN RAISE EXCEPTION 'Refund amount must be at least ৳0.01' USING errcode='22023'; END IF;
    IF p_refund_reference IS NULL OR length(trim(p_refund_reference))<3 OR length(trim(p_refund_reference))>120 THEN RAISE EXCEPTION 'A valid manual refund reference is required'; END IF;
    SELECT coalesce(sum(refund_amount),0)::numeric(12,2) INTO v_prior_refunds FROM public.shopnova_return_requests WHERE order_id=v_request.order_id AND status='refunded' AND id<>p_request_id;
    IF v_prior_refunds+v_refund>v_total THEN RAISE EXCEPTION 'Cumulative refunds cannot exceed the original order total' USING ERRCODE='23514'; END IF;
    UPDATE public.shopnova_return_requests SET status='refunded',refund_amount=v_refund,refund_reference=trim(p_refund_reference),admin_note=coalesce(nullif(trim(p_admin_note),''),admin_note),updated_at=now() WHERE id=p_request_id;
    v_cumulative_refund:=v_prior_refunds+v_refund;
    v_order_fully_refunded:=v_cumulative_refund>=v_total;
    IF v_order_fully_refunded THEN
      UPDATE public.orders SET status='refunded',payment_status='refunded',updated_at=now() WHERE id=v_request.order_id;
      UPDATE public.payments SET status='refunded',metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('manual_refund_reference',trim(p_refund_reference),'manual_refund_amount',v_refund,'cumulative_refund_amount',v_cumulative_refund,'manual_refunded_at',now()),updated_at=now() WHERE order_id=v_request.order_id AND status='successful';
    END IF;
  ELSE
    UPDATE public.shopnova_return_requests SET status=p_new_status,admin_note=coalesce(nullif(trim(p_admin_note),''),admin_note),updated_at=now() WHERE id=p_request_id;
    SELECT coalesce(sum(refund_amount),0)::numeric(12,2) INTO v_cumulative_refund FROM public.shopnova_return_requests WHERE order_id=v_request.order_id AND status='refunded';
  END IF;
  RETURN jsonb_build_object('success',true,'request_id',p_request_id,'status',p_new_status,'refund_amount',CASE WHEN p_new_status='refunded' THEN v_refund ELSE NULL END,'cumulative_refund_amount',v_cumulative_refund,'order_fully_refunded',v_order_fully_refunded);
END;
$function$;
REVOKE ALL ON FUNCTION private.shopnova_admin_review_return_request(uuid,text,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.shopnova_admin_review_return_request(uuid,text,numeric,text,text) TO authenticated;

-- Require a verified TOTP factor and AAL2 for all Staff workspace data/actions.
DO $migration$
DECLARE r record; v_def text; v_new text;
BEGIN
 FOR r IN
  SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='private' AND p.proname IN (
   'bazarika_staff_finance_payouts','bazarika_staff_product_review_queue',
   'bazarika_staff_reply_support_ticket','bazarika_staff_seller_directory',
   'bazarika_staff_support_tickets','bazarika_staff_moderate_product_review'
  )
 LOOP
  v_def:=pg_get_functiondef(r.oid);
  v_new:=regexp_replace(v_def,
   '(?is)if\s+coalesce\(auth\.jwt\(\)->>''aal'',[[:space:]]*''aal1''\)[[:space:]]*<>[[:space:]]*''aal2''[[:space:]]+then[[:space:]]+raise exception ''Additional MFA verification required'' using errcode[[:space:]]*=[[:space:]]*''42501'';[[:space:]]+end if;',
   'if not private.bazarika_mfa_aal2_when_enrolled() then raise exception ''Verified MFA and AAL2 session required'' using errcode=''42501''; end if;');
  IF v_new<>v_def THEN EXECUTE v_new; END IF;
 END LOOP;
END
$migration$;

CREATE OR REPLACE FUNCTION private.bazarika_staff_operations_orders()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT private.bazarika_staff_has_permission('orders.read') THEN
  RAISE EXCEPTION 'Operations order-read permission required' USING errcode='42501';
 END IF;
 IF NOT private.bazarika_mfa_aal2_when_enrolled() THEN
  RAISE EXCEPTION 'Verified MFA and AAL2 session required' USING errcode='42501';
 END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY (x->>'created_at') DESC),'[]'::jsonb)
 INTO v_result
 FROM (
   SELECT jsonb_build_object(
     'id',o.id,'order_number',o.order_number,'status',o.status,
     'payment_status',o.payment_status,'total_amount',o.total_amount,
     'created_at',o.created_at,
     'item_count',(SELECT count(*) FROM public.order_items oi WHERE oi.order_id=o.id)
   ) x
   FROM public.orders o ORDER BY o.created_at DESC LIMIT 50
 ) q;
 RETURN v_result;
END;
$function$;

-- Service-role-only event-state lookup for Moneybag webhook retry handling.
CREATE OR REPLACE FUNCTION public.bazarika_get_moneybag_webhook_event(p_event_id text)
RETURNS TABLE(status text, payload_sha256 text, event_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
  SELECT e.status,e.payload_sha256,e.event_type
  FROM private.bazarika_moneybag_webhook_events e
  WHERE e.event_id=p_event_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.bazarika_get_moneybag_webhook_event(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bazarika_get_moneybag_webhook_event(text) TO service_role;

-- Webhook Edge Function now distinguishes a completed duplicate from an
-- in-progress event and returns retryable 503 for the latter.

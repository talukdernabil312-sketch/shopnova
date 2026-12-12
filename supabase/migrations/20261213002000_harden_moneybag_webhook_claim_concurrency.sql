CREATE OR REPLACE FUNCTION private.bazarika_claim_moneybag_webhook_event(p_event_id text,p_event_type text,p_payload_sha256 text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_event private.bazarika_moneybag_webhook_events%ROWTYPE; v_rows integer;
BEGIN
 IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
 IF p_event_id IS NULL OR length(p_event_id)<1 OR length(p_event_id)>200 OR p_event_type IS NULL OR length(p_event_type)>120 OR p_payload_sha256 !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid webhook event identity' USING ERRCODE='22023'; END IF;
 INSERT INTO private.bazarika_moneybag_webhook_events(event_id,event_type,payload_sha256,status,received_at)
 VALUES(p_event_id,p_event_type,p_payload_sha256,'processing',now())
 ON CONFLICT(event_id) DO NOTHING;
 GET DIAGNOSTICS v_rows = ROW_COUNT;
 IF v_rows>0 THEN RETURN true; END IF;
 SELECT * INTO v_event FROM private.bazarika_moneybag_webhook_events WHERE event_id=p_event_id FOR UPDATE;
 IF NOT FOUND OR v_event.payload_sha256<>p_payload_sha256 OR v_event.event_type<>p_event_type OR v_event.status='processed' THEN RETURN false; END IF;
 IF v_event.received_at > now()-interval '5 minutes' THEN RETURN false; END IF;
 UPDATE private.bazarika_moneybag_webhook_events SET received_at=now() WHERE event_id=p_event_id AND status='processing';
 RETURN FOUND;
END; $$;

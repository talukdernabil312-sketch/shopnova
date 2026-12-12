-- Persist Moneybag webhook event identities and make retries safe.
CREATE TABLE IF NOT EXISTS private.bazarika_moneybag_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  payload_sha256 text NOT NULL,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','processed')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
ALTER TABLE private.bazarika_moneybag_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.bazarika_moneybag_webhook_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.bazarika_moneybag_webhook_events FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION private.bazarika_claim_moneybag_webhook_event(p_event_id text,p_event_type text,p_payload_sha256 text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_status text;
BEGIN
 IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
 IF p_event_id IS NULL OR length(p_event_id)<1 OR length(p_event_id)>200 OR p_event_type IS NULL OR length(p_event_type)>120 OR p_payload_sha256 !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid webhook event identity' USING ERRCODE='22023'; END IF;
 INSERT INTO private.bazarika_moneybag_webhook_events(event_id,event_type,payload_sha256) VALUES(p_event_id,p_event_type,p_payload_sha256) ON CONFLICT(event_id) DO NOTHING;
 SELECT status INTO v_status FROM private.bazarika_moneybag_webhook_events WHERE event_id=p_event_id FOR UPDATE;
 RETURN v_status <> 'processed';
END; $$;
CREATE OR REPLACE FUNCTION private.bazarika_complete_moneybag_webhook_event(p_event_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
 UPDATE private.bazarika_moneybag_webhook_events SET status='processed',processed_at=now() WHERE event_id=p_event_id AND status='processing';
 RETURN FOUND;
END; $$;
CREATE OR REPLACE FUNCTION public.bazarika_claim_moneybag_webhook_event(p_event_id text,p_event_type text,p_payload_sha256 text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
 RETURN private.bazarika_claim_moneybag_webhook_event(p_event_id,p_event_type,p_payload_sha256);
END; $$;
CREATE OR REPLACE FUNCTION public.bazarika_complete_moneybag_webhook_event(p_event_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
 IF COALESCE(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Service role required' USING ERRCODE='42501'; END IF;
 RETURN private.bazarika_complete_moneybag_webhook_event(p_event_id);
END; $$;
REVOKE ALL ON FUNCTION private.bazarika_claim_moneybag_webhook_event(text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.bazarika_complete_moneybag_webhook_event(text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bazarika_claim_moneybag_webhook_event(text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.bazarika_complete_moneybag_webhook_event(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bazarika_claim_moneybag_webhook_event(text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.bazarika_complete_moneybag_webhook_event(text) TO service_role;

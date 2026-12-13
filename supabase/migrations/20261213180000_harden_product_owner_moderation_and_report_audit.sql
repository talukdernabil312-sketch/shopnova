-- Tighten Owner product writes and create an immutable moderation audit trail.
CREATE OR REPLACE FUNCTION private.bazarika_guard_seller_product_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_is_owner boolean := private.bazarika_is_owner();
  v_service boolean := coalesce(current_setting('request.jwt.claim.role',true),'')='service_role';
  v_stock_rpc boolean := coalesce(current_setting('app.bazarika_stock_rpc',true),'')='on';
BEGIN
  IF v_service THEN
    IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF v_is_owner THEN
    IF NOT private.bazarika_mfa_aal2_when_enrolled() THEN
      RAISE EXCEPTION 'Verified MFA and AAL2 session required for Owner product changes' USING errcode='42501';
    END IF;
    IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP='DELETE' THEN
    IF v_uid IS NULL OR OLD.seller_id IS DISTINCT FROM v_uid
       OR NOT private.bazarika_seller_is_eligible(v_uid) OR OLD.is_active THEN
      RAISE EXCEPTION 'Sellers may delete only their own inactive listings' USING errcode='42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP='INSERT' THEN
    IF v_uid IS NULL OR NOT private.bazarika_seller_is_eligible(v_uid) OR NEW.seller_id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'An identity-verified approved seller can only create products under their own account' USING errcode='42501';
    END IF;
    NEW.id:=gen_random_uuid();
    NEW.created_at:=now();
    NEW.updated_at:=now();
    NEW.is_active:=false;
    NEW.is_featured:=false;
    NEW.stock_version:=1;
    RETURN NEW;
  END IF;

  IF OLD.seller_id IS DISTINCT FROM NEW.seller_id OR NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.is_featured IS DISTINCT FROM OLD.is_featured THEN
    RAISE EXCEPTION 'Product ownership and platform-managed fields cannot be changed by a seller' USING errcode='42501';
  END IF;

  IF (NEW.stock_quantity IS DISTINCT FROM OLD.stock_quantity OR NEW.stock_version IS DISTINCT FROM OLD.stock_version)
    AND NOT v_stock_rpc THEN
    RAISE EXCEPTION 'Seller stock and inventory version changes must use the version-checked inventory RPC' USING errcode='42501';
  END IF;

  IF (to_jsonb(NEW)-ARRAY['stock_quantity','stock_version','updated_at']) IS NOT DISTINCT FROM (to_jsonb(OLD)-ARRAY['stock_quantity','stock_version','updated_at']) THEN
    RETURN NEW;
  END IF;

  IF v_uid IS NULL OR NOT private.bazarika_seller_is_eligible(v_uid) OR OLD.seller_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the identity-verified approved owner seller can edit product details' USING errcode='42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bazarika_guard_seller_product_fields ON public.products;
CREATE TRIGGER bazarika_guard_seller_product_fields
BEFORE INSERT OR UPDATE OR DELETE ON public.products
FOR EACH ROW EXECUTE FUNCTION private.bazarika_guard_seller_product_fields();

CREATE TABLE IF NOT EXISTS private.bazarika_product_report_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_id uuid NOT NULL,
  product_id uuid NOT NULL,
  reporter_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  old_status text NOT NULL,
  new_status text NOT NULL,
  admin_note text,
  event_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.bazarika_product_report_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.bazarika_product_report_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.bazarika_product_report_audit FROM anon, authenticated;
REVOKE ALL ON SEQUENCE private.bazarika_product_report_audit_id_seq FROM anon, authenticated;

CREATE OR REPLACE FUNCTION private.bazarika_guard_product_report_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.bazarika_is_owner() THEN
    RAISE EXCEPTION 'Owner access required' USING errcode='42501';
  END IF;
  IF NOT private.bazarika_mfa_aal2_when_enrolled() THEN
    RAISE EXCEPTION 'Verified MFA and AAL2 session required' USING errcode='42501';
  END IF;

  IF TG_OP='DELETE' THEN
    RAISE EXCEPTION 'Product reports are retained for audit and cannot be deleted' USING errcode='42501';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.product_id IS DISTINCT FROM OLD.product_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.details IS DISTINCT FROM OLD.details
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Report identity and submitted evidence are immutable' USING errcode='42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status='pending' AND NEW.status IN ('reviewing','resolved','rejected')) OR
    (OLD.status='reviewing' AND NEW.status IN ('resolved','rejected'))
  ) THEN
    RAISE EXCEPTION 'Invalid or final product-report status transition' USING errcode='23514';
  END IF;

  NEW.updated_at:=now();

  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.admin_note IS DISTINCT FROM OLD.admin_note THEN
    INSERT INTO private.bazarika_product_report_audit
      (report_id,product_id,reporter_id,actor_id,old_status,new_status,admin_note)
    VALUES
      (OLD.id,OLD.product_id,OLD.user_id,auth.uid(),OLD.status,NEW.status,NEW.admin_note);
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bazarika_guard_product_report_moderation ON public.shopnova_product_reports;
CREATE TRIGGER bazarika_guard_product_report_moderation
BEFORE UPDATE OR DELETE ON public.shopnova_product_reports
FOR EACH ROW EXECUTE FUNCTION private.bazarika_guard_product_report_moderation();

REVOKE DELETE ON public.shopnova_product_reports FROM authenticated;

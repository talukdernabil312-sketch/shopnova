-- Safe Owner-only read endpoint for the active marketplace commission.
-- Editing remains intentionally unavailable until the seller-agreement versioning flow is ready.
CREATE OR REPLACE FUNCTION private.bazarika_owner_get_marketplace_commission()
RETURNS numeric(5,2)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_rate numeric(5,2);
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (SELECT private.bazarika_is_owner()) THEN
    RAISE EXCEPTION 'Owner access required' USING ERRCODE = '42501';
  END IF;

  SELECT (s.value #>> '{}')::numeric(5,2)
    INTO v_rate
  FROM public.store_settings s
  WHERE s.key = 'marketplace_commission_percent';

  IF v_rate IS NULL OR v_rate < 0 OR v_rate > 100 THEN
    RAISE EXCEPTION 'Marketplace commission setting is missing or invalid';
  END IF;

  RETURN v_rate;
END;
$function$;

REVOKE ALL ON FUNCTION private.bazarika_owner_get_marketplace_commission() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bazarika_owner_get_marketplace_commission() TO authenticated;

CREATE OR REPLACE FUNCTION public.bazarika_owner_get_marketplace_commission()
RETURNS numeric(5,2)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.bazarika_owner_get_marketplace_commission();
$function$;

REVOKE ALL ON FUNCTION public.bazarika_owner_get_marketplace_commission() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bazarika_owner_get_marketplace_commission() TO authenticated;

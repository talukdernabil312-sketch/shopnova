CREATE OR REPLACE FUNCTION private.bazarika_guard_seller_product_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_stock_rpc boolean := coalesce(current_setting('app.bazarika_stock_rpc', true), '') = 'on';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode='42501';
  END IF;

  v_is_owner := private.bazarika_is_owner();
  IF v_is_owner THEN
    RETURN NEW;
  END IF;

  IF OLD.seller_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Only the product owner may edit this listing' USING errcode='42501';
  END IF;

  -- Seller listing edits must never self-approve, feature, transfer ownership,
  -- or alter inventory outside the version-checked inventory RPC.
  IF NEW.seller_id IS DISTINCT FROM OLD.seller_id
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.is_featured IS DISTINCT FROM OLD.is_featured
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Seller cannot change product ownership, approval, featured status, or creation time' USING errcode='42501';
  END IF;

  IF NOT v_stock_rpc AND (
       NEW.stock_quantity IS DISTINCT FROM OLD.stock_quantity
       OR NEW.stock_version IS DISTINCT FROM OLD.stock_version
     ) THEN
    RAISE EXCEPTION 'Update inventory through the version-checked inventory action' USING errcode='42501';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bazarika_guard_seller_product_update ON public.products;
CREATE TRIGGER bazarika_guard_seller_product_update
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION private.bazarika_guard_seller_product_update();

REVOKE ALL ON FUNCTION private.bazarika_guard_seller_product_update() FROM PUBLIC, anon, authenticated;

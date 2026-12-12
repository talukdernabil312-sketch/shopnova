CREATE OR REPLACE FUNCTION private.bazarika_my_seller_inventory_movements(p_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF v_user_id IS NULL OR NOT private.bazarika_seller_is_eligible(v_user_id) THEN
    RAISE EXCEPTION 'Approved seller access required' USING errcode = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]'::jsonb)
    INTO v_result
  FROM (
    SELECT id, product_id, product_name, sku, old_stock, new_stock,
           quantity_delta, event_type, created_at
    FROM private.bazarika_inventory_movements
    WHERE seller_id = v_user_id
    ORDER BY created_at DESC
    LIMIT greatest(1, least(coalesce(p_limit, 50), 100))
  ) AS x;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION private.bazarika_my_seller_inventory_movements(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bazarika_my_seller_inventory_movements(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.bazarika_my_seller_inventory_movements(p_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.bazarika_my_seller_inventory_movements(p_limit);
$function$;

REVOKE ALL ON FUNCTION public.bazarika_my_seller_inventory_movements(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bazarika_my_seller_inventory_movements(integer) TO authenticated;

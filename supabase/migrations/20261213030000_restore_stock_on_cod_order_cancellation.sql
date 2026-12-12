CREATE OR REPLACE FUNCTION private.shopnova_cancel_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_order public.orders%rowtype;
  v_item record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode='42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING errcode='P0002';
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending orders can be cancelled by the customer' USING errcode='22023';
  END IF;

  IF v_order.payment_method <> 'cash_on_delivery' OR v_order.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'This order cannot be cancelled online. Please contact ShopNova support' USING errcode='22023';
  END IF;

  -- The product guard permits stock changes only through the controlled RPC path.
  -- This transaction-local flag allows the guarded stock restoration below.
  PERFORM set_config('app.bazarika_stock_rpc', 'on', true);

  FOR v_item IN
    SELECT product_id, quantity
    FROM public.order_items
    WHERE order_id = p_order_id AND product_id IS NOT NULL
    ORDER BY product_id
  LOOP
    UPDATE public.products
    SET stock_quantity = stock_quantity + v_item.quantity,
        updated_at = now()
    WHERE id = v_item.product_id;
  END LOOP;

  UPDATE public.orders
  SET status = 'cancelled', updated_at = now()
  WHERE id = p_order_id;

  RETURN jsonb_build_object('success', true, 'order_id', p_order_id, 'status', 'cancelled');
END;
$function$;

-- Set the marketplace commission to 5% for all new seller orders.
-- Historical orders and ledger entries are intentionally unchanged.
UPDATE public.store_settings SET value=to_jsonb(5::numeric),updated_at=now() WHERE key='marketplace_commission_percent';

CREATE OR REPLACE FUNCTION public.shopnova_set_order_item_commission()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_seller uuid;
  v_rate numeric(5,2);
  v_setting jsonb;
BEGIN
  SELECT p.seller_id
    INTO v_seller
  FROM public.products p
  WHERE p.id = NEW.product_id;

  NEW.seller_id := v_seller;

  SELECT s.value
    INTO v_setting
  FROM public.store_settings s
  WHERE s.key = 'marketplace_commission_percent';

  IF v_setting IS NULL THEN
    v_rate := 5;
  ELSE
    BEGIN
      v_rate := (v_setting #>> '{}')::numeric;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Marketplace commission setting must be a numeric percentage between 0 and 100';
    END;
  END IF;

  IF v_rate IS NULL OR v_rate < 0 OR v_rate > 100 THEN
    RAISE EXCEPTION 'Marketplace commission percentage must be between 0 and 100';
  END IF;

  IF v_seller IS NULL THEN
    NEW.platform_commission := 0;
    NEW.seller_net_amount := 0;
  ELSE
    NEW.platform_commission := round(NEW.line_total * v_rate / 100, 2);
    NEW.seller_net_amount := NEW.line_total - NEW.platform_commission;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.shopnova_place_order(p_address_id uuid, p_customer_note text, p_coupon_code text, p_payment_method text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog, public, private'
AS $function$
DECLARE
  v_user_id uuid:=auth.uid();
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12,2):=0;
  v_delivery_fee numeric(12,2):=0;
  v_commission_percent numeric(5,2):=5;
  v_item record;
  v_commission numeric(12,2);
  v_seller_net numeric(12,2);
  v_discount numeric(12,2):=0;
  v_coupon_id uuid;
  v_coupon_code text;
  v_kyc_status text;
  v_seller_status text;
  v_email_confirmed_at timestamptz;
  v_cart_item_count integer:=0;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required' USING errcode='42501'; END IF;
  SELECT u.email_confirmed_at INTO v_email_confirmed_at FROM auth.users u WHERE u.id=v_user_id;
  IF v_email_confirmed_at IS NULL THEN RAISE EXCEPTION 'Please verify your email address before placing an order' USING errcode='42501'; END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash_on_delivery','moneybag','sslcommerz') THEN RAISE EXCEPTION 'Unsupported payment method'; END IF;
  IF p_address_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.addresses a WHERE a.id=p_address_id AND a.user_id=v_user_id) THEN RAISE EXCEPTION 'A valid delivery address is required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.cart_items ci WHERE ci.user_id=v_user_id) THEN RAISE EXCEPTION 'Your cart is empty'; END IF;

  SELECT coalesce((s.value #>> '{}')::numeric,5) INTO v_commission_percent
  FROM public.store_settings s WHERE s.key='marketplace_commission_percent';
  v_commission_percent:=coalesce(v_commission_percent,5);
  IF v_commission_percent<0 OR v_commission_percent>100 THEN RAISE EXCEPTION 'Invalid marketplace commission configuration'; END IF;

  FOR v_item IN
    SELECT ci.product_id,ci.quantity,p.name,p.sku,p.price,p.stock_quantity,p.seller_id,p.is_active
    FROM public.cart_items ci JOIN public.products p ON p.id=ci.product_id
    WHERE ci.user_id=v_user_id ORDER BY p.id FOR UPDATE OF ci,p
  LOOP
    v_cart_item_count:=v_cart_item_count+1;
    IF NOT v_item.is_active THEN RAISE EXCEPTION 'A product in your cart is no longer available: %',v_item.name; END IF;
    IF v_item.seller_id IS NOT NULL THEN
      SELECT k.status INTO v_kyc_status FROM public.shopnova_seller_kyc k WHERE k.user_id=v_item.seller_id FOR SHARE;
      IF NOT FOUND OR v_kyc_status<>'approved' THEN RAISE EXCEPTION 'Seller identity verification is not currently approved for product: %',v_item.name; END IF;
      SELECT s.status INTO v_seller_status FROM public.shopnova_sellers s WHERE s.user_id=v_item.seller_id FOR SHARE;
      IF NOT FOUND OR v_seller_status<>'approved' THEN RAISE EXCEPTION 'Seller is not currently eligible to receive new orders for product: %',v_item.name; END IF;
    END IF;
    IF v_item.stock_quantity<v_item.quantity THEN RAISE EXCEPTION 'Insufficient stock for product: %',v_item.name; END IF;
    v_subtotal:=v_subtotal+(v_item.price*v_item.quantity);
  END LOOP;

  -- A concurrent checkout may have emptied this cart while this transaction waited for row locks.
  -- Never create a zero-item order from a stale pre-lock cart existence check.
  IF v_cart_item_count=0 THEN
    RAISE EXCEPTION 'Your cart changed during checkout. Please review your cart and try again' USING errcode='40001';
  END IF;

  v_delivery_fee:=private.shopnova_delivery_fee(p_address_id,v_subtotal);
  IF p_coupon_code IS NOT NULL AND length(trim(p_coupon_code))>0 THEN
    SELECT x.coupon_id,x.code,x.discount_amount INTO v_coupon_id,v_coupon_code,v_discount
    FROM private.shopnova_calculate_coupon(p_coupon_code,v_user_id,v_subtotal,true) x;
    IF v_coupon_id IS NULL THEN RAISE EXCEPTION 'Coupon could not be applied'; END IF;
  END IF;

  INSERT INTO public.orders(user_id,address_id,payment_method,payment_status,status,subtotal,delivery_fee,discount_amount,total_amount,customer_note,coupon_code)
  VALUES(v_user_id,p_address_id,p_payment_method,'unpaid','pending',v_subtotal,v_delivery_fee,v_discount,greatest(0,v_subtotal+v_delivery_fee-v_discount),nullif(left(coalesce(p_customer_note,''),1000),'' ))
  RETURNING id,order_number INTO v_order_id,v_order_number;
  INSERT INTO public.shopnova_order_status_history(order_id,old_status,new_status,actor_id) VALUES(v_order_id,null,'pending',v_user_id);

  PERFORM set_config('app.bazarika_stock_rpc','on',true);
  FOR v_item IN
    SELECT ci.product_id,ci.quantity,p.name,p.sku,p.price,p.seller_id
    FROM public.cart_items ci JOIN public.products p ON p.id=ci.product_id
    WHERE ci.user_id=v_user_id ORDER BY p.id
  LOOP
    IF v_item.seller_id IS NULL THEN v_commission:=0; v_seller_net:=v_item.price*v_item.quantity;
    ELSE v_commission:=round((v_item.price*v_item.quantity)*v_commission_percent/100,2); v_seller_net:=(v_item.price*v_item.quantity)-v_commission;
    END IF;
    INSERT INTO public.order_items(order_id,product_id,product_name,sku,unit_price,quantity,line_total,seller_id,platform_commission,seller_net_amount)
    VALUES(v_order_id,v_item.product_id,v_item.name,v_item.sku,v_item.price,v_item.quantity,v_item.price*v_item.quantity,v_item.seller_id,v_commission,v_seller_net);
    UPDATE public.products SET stock_quantity=stock_quantity-v_item.quantity WHERE id=v_item.product_id;
  END LOOP;

  IF v_coupon_id IS NOT NULL THEN
    INSERT INTO public.shopnova_coupon_redemptions(coupon_id,order_id,user_id,discount_amount) VALUES(v_coupon_id,v_order_id,v_user_id,v_discount);
  END IF;
  DELETE FROM public.cart_items WHERE user_id=v_user_id;
  RETURN jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,'delivery_fee',v_delivery_fee,'discount_amount',v_discount,'total_amount',greatest(0,v_subtotal+v_delivery_fee-v_discount),'coupon_code',v_coupon_code,'payment_method',p_payment_method,'commission_percent',v_commission_percent,'status','pending');
END;
$function$
;

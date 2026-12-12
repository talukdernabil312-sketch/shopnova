
create or replace function private.shopnova_admin_update_order_status(
  p_order_id uuid,
  p_new_status text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_allowed boolean := false;
  v_total integer;
  v_approved integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;

  if private.bazarika_is_owner() then
    if not private.bazarika_mfa_aal2_when_enrolled() then
      raise exception 'Additional MFA verification required' using errcode='42501';
    end if;
  else
    if not private.bazarika_staff_has_permission('orders.update_status') then
      raise exception 'Operations staff permission required' using errcode='42501';
    end if;
    if coalesce(auth.jwt()->>'aal','aal1') <> 'aal2' then
      raise exception 'Staff must complete MFA verification' using errcode='42501';
    end if;
  end if;

  if p_order_id is null or p_new_status is null
     or p_new_status not in ('pending','confirmed','processing','shipped','delivered','cancelled') then
    raise exception 'Invalid order or status' using errcode='22023';
  end if;

  select * into v_order
  from public.orders
  where id=p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode='P0002';
  end if;

  if v_order.status=p_new_status then
    return jsonb_build_object('success',true,'unchanged',true,'status',v_order.status);
  end if;

  v_allowed := case v_order.status
    when 'pending' then p_new_status in ('confirmed','cancelled')
    when 'confirmed' then p_new_status in ('processing','cancelled')
    when 'processing' then p_new_status in ('shipped','cancelled')
    when 'shipped' then p_new_status='delivered'
    else false
  end;

  if not v_allowed then
    raise exception 'Invalid order status transition: % -> %',v_order.status,p_new_status;
  end if;

  if p_new_status='delivered' then
    select count(*)::integer into v_total
    from public.order_items where order_id=p_order_id;

    select count(*)::integer into v_approved
    from public.order_items oi
    join public.shopnova_seller_fulfillments f on f.order_item_id=oi.id
    where oi.order_id=p_order_id
      and f.delivery_proof_path is not null
      and f.proof_review_status='approved';

    if v_total=0 or v_approved<>v_total then
      raise exception 'Every order item must have an approved delivery proof before marking delivered';
    end if;
  end if;

  if p_new_status='cancelled' then
    if v_order.payment_status not in ('unpaid','failed') then
      raise exception 'Paid orders must go through the refund workflow before cancellation';
    end if;

    -- Product stock guard permits controlled stock changes only in trusted RPC context.
    perform pg_catalog.set_config('app.bazarika_stock_rpc','on',true);

    update public.products p
    set stock_quantity=p.stock_quantity+x.qty,
        updated_at=pg_catalog.now()
    from (
      select product_id, sum(quantity)::integer qty
      from public.order_items
      where order_id=p_order_id and product_id is not null
      group by product_id
    ) x
    where p.id=x.product_id;
  end if;

  update public.orders
  set status=p_new_status, updated_at=pg_catalog.now()
  where id=p_order_id;

  return jsonb_build_object(
    'success',true,
    'order_id',p_order_id,
    'old_status',v_order.status,
    'status',p_new_status
  );
end
$function$;

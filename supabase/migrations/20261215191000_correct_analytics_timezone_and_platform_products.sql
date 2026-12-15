-- Keep analytics date filters aligned with the Bangladesh business calendar.
-- Include A.R.T-owned products in the product performance breakdown.
do $patch$
declare v_def text; v_old text; v_new text;
begin
 v_def:=pg_get_functiondef('private.bazarika_owner_marketplace_analytics(date,date)'::regprocedure);
 v_old:='and l.created_at>=p_from::timestamptz and l.created_at<(p_to+1)::timestamptz';
 v_new:='and l.created_at >= (p_from::timestamp at time zone ''Asia/Dhaka'') and l.created_at < ((p_to+1)::timestamp at time zone ''Asia/Dhaka'')';
 if position(v_old in v_def)=0 then raise exception 'Expected date filter not found'; end if;
 v_def:=replace(v_def,v_old,v_new);
 v_old:='coalesce(sum(a.gross_amount) filter(where a.event_type=''sale''),0) gross_sales,
   coalesce(sum(a.gross_amount) filter(where a.event_type=''refund_adjustment''),0) refunds,
   coalesce(sum(a.seller_net_amount),0) seller_net,
   coalesce(sum(oi.quantity) filter(where a.event_type=''sale''),0)::int units_sold,
   count(distinct a.order_id) filter(where a.event_type=''sale'')::int orders
  from public.products p join public.order_items oi on oi.product_id=p.id
  join accounting a on a.order_item_id=oi.id and a.event_type in (''sale'',''refund_adjustment'')';
 v_new:='coalesce(sum(a.gross_amount) filter(where a.event_type in (''sale'',''platform_sale'')),0) gross_sales,
   coalesce(sum(a.gross_amount) filter(where a.event_type in (''refund_adjustment'',''platform_item_refund_adjustment'')),0) refunds,
   coalesce(sum(a.seller_net_amount),0) seller_net,
   coalesce(sum(oi.quantity) filter(where a.event_type in (''sale'',''platform_sale'')),0)::int units_sold,
   count(distinct a.order_id) filter(where a.event_type in (''sale'',''platform_sale''))::int orders
  from public.products p join public.order_items oi on oi.product_id=p.id
  join accounting a on a.order_item_id=oi.id and a.event_type in (''sale'',''refund_adjustment'',''platform_sale'',''platform_item_refund_adjustment'')';
 if position(v_old in v_def)=0 then raise exception 'Expected product performance query not found'; end if;
 v_def:=replace(v_def,v_old,v_new);
 execute v_def;
end;
$patch$;

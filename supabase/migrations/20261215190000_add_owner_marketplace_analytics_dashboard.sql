-- Owner-only, MFA-protected marketplace BI aggregates.
create or replace function private.bazarika_owner_marketplace_analytics(p_from date default current_date-29,p_to date default current_date)
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare v_result jsonb;
begin
 if auth.uid() is null or not private.bazarika_is_owner() then raise exception 'Owner access required' using errcode='42501'; end if;
 if not private.bazarika_mfa_aal2_when_enrolled() then raise exception 'Verified MFA and AAL2 session required' using errcode='42501'; end if;
 if p_from is null or p_to is null or p_from>p_to or p_to>current_date or p_to-p_from>365 then raise exception 'Invalid date range (maximum 366 days; end date cannot be in the future)' using errcode='22023'; end if;
 with accounting as (
  select l.* from private.bazarika_financial_ledger l join public.orders o on o.id=l.order_id
  where l.event_type in ('sale','refund_adjustment','platform_promotion','promotion_refund_adjustment','platform_sale','platform_item_refund_adjustment','platform_delivery_refund_adjustment')
   and o.status in ('delivered','refunded') and o.payment_status in ('paid','refunded')
   and l.created_at>=p_from::timestamptz and l.created_at<(p_to+1)::timestamptz
 ), totals as (
  select
   coalesce(sum(gross_amount) filter(where event_type in ('sale','platform_sale')),0) gross,
   coalesce(sum(gross_amount) filter(where event_type in ('refund_adjustment','platform_item_refund_adjustment','platform_delivery_refund_adjustment')),0) refunds,
   coalesce(sum(platform_commission) filter(where event_type='sale'),0)-coalesce(sum(platform_commission) filter(where event_type='refund_adjustment'),0) commission,
   coalesce(sum(gross_amount) filter(where event_type='platform_promotion'),0) promo,
   coalesce(sum(gross_amount) filter(where event_type='promotion_refund_adjustment'),0) promo_reversed,
   coalesce(sum(gross_amount) filter(where event_type='platform_sale'),0) platform_sales,
   coalesce(sum(gross_amount) filter(where event_type='platform_item_refund_adjustment'),0) platform_refunds,
   coalesce(sum(gross_amount) filter(where event_type='platform_delivery_refund_adjustment'),0) delivery_refunds,
   coalesce(sum(seller_net_amount) filter(where event_type in ('sale','refund_adjustment')),0) seller_net,
   count(distinct order_id) filter(where event_type in ('sale','platform_sale'))::int orders
  from accounting
 ), lifetime as (
  select coalesce(sum(l.seller_net_amount),0) earned
  from private.bazarika_financial_ledger l join public.orders o on o.id=l.order_id
  where l.event_type in ('sale','refund_adjustment') and o.status in ('delivered','refunded') and o.payment_status in ('paid','refunded')
 ), payouts as (
  select coalesce(sum(amount) filter(where status='pending'),0) pending,coalesce(sum(amount) filter(where status='approved'),0) approved
  from public.shopnova_payout_requests
 ), paid as (
  select coalesce(-sum(seller_net_amount),0) amount from private.bazarika_financial_ledger where event_type='seller_payout'
 ), sellers as (
  select s.user_id seller_id,s.store_name,
   coalesce(sum(a.gross_amount) filter(where a.event_type='sale'),0) gross_sales,
   coalesce(sum(a.gross_amount) filter(where a.event_type='refund_adjustment'),0) refunds,
   coalesce(sum(a.platform_commission) filter(where a.event_type='sale'),0)-coalesce(sum(a.platform_commission) filter(where a.event_type='refund_adjustment'),0) commission,
   coalesce(sum(a.seller_net_amount),0) seller_net,
   count(distinct a.order_id) filter(where a.event_type='sale')::int orders
  from public.shopnova_sellers s left join accounting a on a.seller_id=s.user_id and a.event_type in ('sale','refund_adjustment')
  group by s.user_id,s.store_name
 ), products_perf as (
  select p.id product_id,p.name,
   coalesce(sum(a.gross_amount) filter(where a.event_type='sale'),0) gross_sales,
   coalesce(sum(a.gross_amount) filter(where a.event_type='refund_adjustment'),0) refunds,
   coalesce(sum(a.seller_net_amount),0) seller_net,
   coalesce(sum(oi.quantity) filter(where a.event_type='sale'),0)::int units_sold,
   count(distinct a.order_id) filter(where a.event_type='sale')::int orders
  from public.products p join public.order_items oi on oi.product_id=p.id
  join accounting a on a.order_item_id=oi.id and a.event_type in ('sale','refund_adjustment')
  group by p.id,p.name
 ), monthly as (
  select to_char(date_trunc('month',created_at at time zone 'Asia/Dhaka'),'YYYY-MM') month_key,
   coalesce(sum(gross_amount) filter(where event_type in ('sale','platform_sale')),0) gross_sales,
   coalesce(sum(gross_amount) filter(where event_type in ('refund_adjustment','platform_item_refund_adjustment','platform_delivery_refund_adjustment')),0) refunds
  from accounting group by date_trunc('month',created_at at time zone 'Asia/Dhaka')
 )
 select jsonb_build_object(
  'currency','BDT','timezone','Asia/Dhaka','from_date',p_from,'to_date',p_to,'generated_at',now(),
  'period',jsonb_build_object(
   'gross_sales',t.gross,'refunds',t.refunds,'net_sales_after_refunds',t.gross-t.refunds,
   'platform_commission_before_promotions',t.commission,'promotion_expense',t.promo,'promotion_refund_reversed',t.promo_reversed,
   'platform_commission_net',t.commission-t.promo+t.promo_reversed,
   'platform_owned_product_net',t.platform_sales-t.platform_refunds,'delivery_refunds',t.delivery_refunds,
   'platform_net_revenue_before_operating_costs',t.commission-t.promo+t.promo_reversed+t.platform_sales-t.platform_refunds-t.delivery_refunds,
   'seller_net_earned',t.seller_net,'orders',t.orders),
  'payouts',jsonb_build_object('lifetime_seller_net_earned',l.earned,'lifetime_paid',pd.amount,'pending',py.pending,'approved',py.approved,
   'unpaid_seller_liability',l.earned-pd.amount,'reserved_pending_and_approved',py.pending+py.approved,
   'unreserved_liability',l.earned-pd.amount-py.pending-py.approved),
  'catalog',jsonb_build_object('total_products',(select count(*) from public.products),
   'published_products',(select count(*) from public.products where is_active),
   'approved_sellers',(select count(*) from public.shopnova_sellers where status='approved')),
  'top_sellers',coalesce((select jsonb_agg(to_jsonb(x) order by x.gross_sales desc) from (select * from sellers where gross_sales<>0 or refunds<>0 order by gross_sales desc limit 10)x),'[]'::jsonb),
  'top_products',coalesce((select jsonb_agg(to_jsonb(x) order by x.gross_sales desc) from (select * from products_perf order by gross_sales desc limit 10)x),'[]'::jsonb),
  'monthly_trend',coalesce((select jsonb_agg(to_jsonb(m) order by m.month_key) from monthly m),'[]'::jsonb)
 ) into v_result from totals t cross join lifetime l cross join payouts py cross join paid pd;
 return v_result;
end;$f$;

revoke all on function private.bazarika_owner_marketplace_analytics(date,date) from public,anon;
grant execute on function private.bazarika_owner_marketplace_analytics(date,date) to authenticated;

create or replace function public.bazarika_owner_marketplace_analytics(p_from date default current_date-29,p_to date default current_date)
returns jsonb language sql stable set search_path='' as $f$
 select private.bazarika_owner_marketplace_analytics(p_from,p_to);
$f$;
revoke all on function public.bazarika_owner_marketplace_analytics(date,date) from public,anon;
grant execute on function public.bazarika_owner_marketplace_analytics(date,date) to authenticated;

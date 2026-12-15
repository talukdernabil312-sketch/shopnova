create or replace function public.bazarika_public_seller_reputation(p_seller_id uuid)
returns jsonb language sql stable security definer set search_path=''
as $function$
with approved_seller as (
 select s.user_id from public.shopnova_sellers s where s.user_id=p_seller_id and s.status='approved'
), seller_orders as (
 select distinct o.id,o.status from public.order_items oi join public.orders o on o.id=oi.order_id
 where oi.seller_id=p_seller_id and o.created_at>=pg_catalog.now()-interval '90 days'
), order_stats as (
 select count(*) filter(where status='delivered')::integer delivered_orders,
  count(*) filter(where status in ('cancelled','refunded'))::integer cancelled_orders,
  count(*) filter(where status in ('delivered','cancelled','refunded'))::integer terminal_orders
 from seller_orders
), review_stats as (
 select count(*)::integer review_count,round(avg(r.rating)::numeric,2) average_rating
 from public.shopnova_product_reviews r join public.order_items oi on oi.id=r.order_item_id
 where oi.seller_id=p_seller_id and r.status='published'
)
select case when exists(select 1 from approved_seller) then
 jsonb_build_object('period_days',90,'delivered_orders',o.delivered_orders,
  'completion_rate',case when o.terminal_orders=0 then null else round(100.0*o.delivered_orders/o.terminal_orders,1) end,
  'verified_review_count',r.review_count,
  'average_rating',case when r.review_count>=3 then r.average_rating else null end,
  'reputation_score',case when o.terminal_orders<5 then null else greatest(0,least(100,round(
    80.0*o.delivered_orders/nullif(o.terminal_orders,0)
    +case when r.review_count>=5 then 20.0*coalesce(r.average_rating,3.0)/5 else 0 end
  )))::integer end,
  'sample_status',case when o.terminal_orders<5 then 'building_history'
    when r.review_count<5 then 'limited_reviews' else 'established' end)
 else null end
from order_stats o cross join review_stats r;
$function$;
revoke all on function public.bazarika_public_seller_reputation(uuid) from public;
grant execute on function public.bazarika_public_seller_reputation(uuid) to anon,authenticated;

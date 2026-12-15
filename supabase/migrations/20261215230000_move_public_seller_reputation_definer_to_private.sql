-- Keep the public reputation RPC as SECURITY INVOKER.
-- The narrowly scoped aggregate query lives in the non-exposed private schema.
CREATE OR REPLACE FUNCTION private.bazarika_public_seller_reputation(p_seller_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
with approved_seller as (
 select s.user_id from public.shopnova_sellers s
 where s.user_id=p_seller_id and s.status='approved'
), seller_orders as (
 select distinct o.id,o.status from public.order_items oi
 join public.orders o on o.id=oi.order_id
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
 jsonb_build_object(
  'period_days',90,
  'delivered_orders',o.delivered_orders,
  'completion_rate',case when o.terminal_orders=0 then null else round(100.0*o.delivered_orders/o.terminal_orders,1) end,
  'verified_review_count',r.review_count,
  'average_rating',case when r.review_count>=3 then r.average_rating else null end,
  'reputation_score',case when o.terminal_orders<5 then null else greatest(0,least(100,round(
    80.0*o.delivered_orders/nullif(o.terminal_orders,0)
    +case when r.review_count>=5 then 20.0*coalesce(r.average_rating,3.0)/5 else 0 end
  )))::integer end,
  'sample_status',case when o.terminal_orders<5 then 'building_history'
    when r.review_count<5 then 'limited_reviews' else 'established' end
 ) else null end
from order_stats o cross join review_stats r;
$function$;
REVOKE ALL ON FUNCTION private.bazarika_public_seller_reputation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.bazarika_public_seller_reputation(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.bazarika_public_seller_reputation(p_seller_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.bazarika_public_seller_reputation(p_seller_id);
$function$;
REVOKE ALL ON FUNCTION public.bazarika_public_seller_reputation(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bazarika_public_seller_reputation(uuid) TO anon, authenticated;

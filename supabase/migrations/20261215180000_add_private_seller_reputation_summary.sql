create or replace function private.bazarika_my_seller_reputation()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_seller uuid := auth.uid();
  v_result jsonb;
begin
  if v_seller is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.shopnova_sellers s
    where s.user_id=v_seller and s.status='approved'
  ) then
    raise exception 'Approved seller account required' using errcode='42501';
  end if;

  with seller_orders as (
    select distinct o.id,o.status
    from public.order_items oi join public.orders o on o.id=oi.order_id
    where oi.seller_id=v_seller and o.created_at >= pg_catalog.now()-interval '90 days'
  ),
  order_stats as (
    select count(*) filter(where status='delivered')::integer delivered_orders,
      count(*) filter(where status in ('cancelled','refunded'))::integer cancelled_or_refunded_orders,
      count(*) filter(where status in ('delivered','cancelled','refunded'))::integer terminal_orders,
      count(*) filter(where status in ('pending','confirmed','processing','shipped'))::integer open_orders
    from seller_orders
  ),
  review_stats as (
    select count(*)::integer review_count,round(avg(r.rating)::numeric,2) average_rating,
      count(*) filter(where r.rating<=2)::integer low_rating_count
    from public.shopnova_product_reviews r
    join public.order_items oi on oi.id=r.order_item_id
    join public.orders o on o.id=oi.order_id
    where oi.seller_id=v_seller and r.status='published'
  ),
  return_stats as (
    select count(distinct rr.id)::integer open_return_requests
    from public.shopnova_return_requests rr
    join public.order_items oi on oi.order_id=rr.order_id
    where oi.seller_id=v_seller and rr.status in ('pending','approved','reviewing')
  ),
  proof_stats as (
    select count(*) filter(where sf.proof_review_status='rejected')::integer rejected_proofs,
      count(*) filter(where sf.proof_review_status in ('approved','rejected'))::integer reviewed_proofs
    from public.shopnova_seller_fulfillments sf
    where sf.seller_id=v_seller and sf.created_at >= pg_catalog.now()-interval '90 days'
  ),
  metrics as (
    select os.*,rs.review_count,rs.average_rating,rs.low_rating_count,
      re.open_return_requests,ps.rejected_proofs,ps.reviewed_proofs
    from order_stats os cross join review_stats rs cross join return_stats re cross join proof_stats ps
  )
  select jsonb_build_object(
    'period_days',90,'delivered_orders',delivered_orders,
    'cancelled_or_refunded_orders',cancelled_or_refunded_orders,'open_orders',open_orders,
    'terminal_orders',terminal_orders,
    'completion_rate',case when terminal_orders=0 then null else round(100.0*delivered_orders/terminal_orders,1) end,
    'average_rating',average_rating,'published_review_count',review_count,
    'low_rating_count',low_rating_count,'open_return_requests',open_return_requests,
    'rejected_delivery_proofs',rejected_proofs,'reviewed_delivery_proofs',reviewed_proofs,
    'reputation_score',case when terminal_orders<5 then null else greatest(0,least(100,round(
      80.0*delivered_orders/nullif(terminal_orders,0)
      + case when review_count>=5 then 20.0*coalesce(average_rating,3.0)/5 else 0 end
    )))::integer end,
    'score_status',case when terminal_orders<5 then 'insufficient_order_history'
      when review_count<5 then 'limited_review_sample' else 'established_sample' end
  ) into v_result from metrics;
  return v_result;
end;
$function$;

revoke all on function private.bazarika_my_seller_reputation() from public,anon,authenticated;
grant execute on function private.bazarika_my_seller_reputation() to authenticated;

create or replace function public.bazarika_my_seller_reputation()
returns jsonb language sql stable security invoker set search_path=''
as $function$ select private.bazarika_my_seller_reputation(); $function$;

revoke all on function public.bazarika_my_seller_reputation() from public,anon;
grant execute on function public.bazarika_my_seller_reputation() to authenticated;
